import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { Page, Route } from 'playwright';

import { StoryIndexEntry } from './story-index-entry.model';
import { StorybookChannel } from './storybook-channel.model';

const STORYBOOK_PATH: string = path.resolve(import.meta.dirname, '../dist/storybook/ui');
// playwright answers every request to this origin from the build, so no server has to run. https, so the page is a
// secure context like a real site, which WebCrypto, used by passkeys and DPoP, needs; no certificate is involved.
const STORYBOOK_ORIGIN: string = 'https://storybook.test';

/**
 * The index.json storybook builds.
 */
type StoryIndex = {
    /**
     * The stories and docs pages by their id.
     */
    entries: Record<string, StoryIndexEntry>
};

/**
 * Utilities for testing the stories of the storybook that the global setup builds, in a real browser.
 */
export abstract class StorybookUtilities {
    /**
     * Finds every story of the build.
     * @returns The stories, without docs pages.
     */
    static findStories(): StoryIndexEntry[] {
        const index: StoryIndex = JSON.parse(readFileSync(path.join(STORYBOOK_PATH, 'index.json'), 'utf8')) as StoryIndex;
        return Object.values(index.entries).filter(entry => entry.type === 'story');
    }

    // vitest only shards by file, and checking every story is one file which takes long, so a CI job takes a part of
    // the stories itself. Every n-th story rather than a block, so the parts of a component are spread over the jobs.
    /**
     * Finds the part of the stories one of several jobs checks.
     * @param shard - Which part, like '2/4' for the second of four. Without one, every story.
     * @returns The stories of the part.
     * @throws {Error} When the shard is no part, like '5/4'.
     */
    static findStoriesOfShard(shard: string | undefined): StoryIndexEntry[] {
        const stories: StoryIndexEntry[] = this.findStories();
        if (shard == undefined || shard === '') {
            return stories;
        }
        const [index, count] = shard.split('/').map(Number);
        const isPart: boolean = index != undefined && count != undefined && Number.isInteger(index) && Number.isInteger(count);
        if (!isPart || index < 1 || index > count) {
            throw new Error(`The shard '${shard}' is no part like '2/4'.`);
        }
        return stories.filter((_, position) => position % count === index - 1);
    }

    /**
     * Opens a story on its own, like the canvas of storybook shows it.
     * @param page - The page to open the story in.
     * @param id - The id of the story.
     * @throws {Error} When the story failed to render.
     */
    static async renderStory(page: Page, id: string): Promise<void> {
        await page.route(`${STORYBOOK_ORIGIN}/**`, route => this.serveStorybook(route));
        // the a11y addon would run AXE in the story as well, which the tests do themselves: two runs at once fail with
        // "Axe is already running". Its manual mode only runs it from the panel.
        await page.goto(`${STORYBOOK_ORIGIN}/iframe.html?id=${id}&viewMode=story&globals=a11y.manual:!true`);
        // storybook shows either the story or its error once rendering finished.
        await page.waitForSelector('body.sb-show-main, body.sb-show-errordisplay');
        if (await page.locator('body.sb-show-errordisplay').count()) {
            throw new Error(`The story failed to render: ${await page.locator('#error-message').textContent()}`);
        }
    }

    /**
     * Shows another story in a page renderStory opened, like the sidebar of storybook does, which is much quicker than
     * loading storybook again. What the story before kept in the local and session storage is gone first, like in a page
     * of its own; storybook removes what it rendered.
     * @param page - The page to show the story in.
     * @param id - The id of the story.
     * @throws {Error} When the story failed to render.
     */
    static async switchStory(page: Page, id: string): Promise<void> {
        const error: string | undefined = await page.evaluate(async storyId => {
            localStorage.clear();
            sessionStorage.clear();
            const channel: StorybookChannel = window.__STORYBOOK_ADDONS_CHANNEL__;
            return await new Promise<string | undefined>(resolve => {
                // the story rendered, or why it didn't.
                const outcomes: Record<string, (payload: unknown) => string | undefined> = {
                    storyRendered: () => undefined,
                    storyErrored: payload => JSON.stringify(payload),
                    storyThrewException: payload => String(payload),
                    storyMissing: () => `There is no story ${storyId}.`
                };
                const listeners: [string, (payload: unknown) => void][] = Object.entries(outcomes).map(([event, resolveError]) => {
                    return [
                        event, payload => {
                            for (const [name, listener] of listeners) {
                                channel.off(name, listener);
                            }
                            resolve(resolveError(payload));
                        }
                    ];
                });
                for (const [name, listener] of listeners) {
                    channel.on(name, listener);
                }
                channel.emit('setCurrentStory', { storyId, viewMode: 'story' });
            });
        }, id);
        if (error != undefined) {
            throw new Error(`The story failed to render: ${error}`);
        }
    }

    private static async serveStorybook(route: Route): Promise<void> {
        const filePath: string = path.join(STORYBOOK_PATH, new URL(route.request().url()).pathname);
        await (existsSync(filePath) ? route.fulfill({ path: filePath }) : route.fulfill({ status: 404 }));
    }
}