import { AxeBuilder } from '@axe-core/playwright';
import { AxeResults } from 'axe-core';
import { Browser, chromium, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';

import { PAGE_LEVEL_RULES } from '../projects/ui/.storybook/page-level-rules';
import { StoryIndexEntry } from './story-index-entry.model';
import { StorybookUtilities } from './storybook.utilities';

/**
 * The color scheme of the operating system a story gets checked in, which the tokens follow.
 */
type ColorScheme = 'light' | 'dark';

/**
 * A story and the color scheme of the operating system it gets checked in.
 */
type StoryCheck = StoryIndexEntry & {
    /**
     * The color scheme the browser reports.
     */
    colorScheme: ColorScheme
};

// every story, or the part of them a CI job checks, like ACCESSIBILITY_SHARD=2/4
const STORY_CHECKS: StoryCheck[] = StorybookUtilities.findStoriesOfShard(process.env['ACCESSIBILITY_SHARD'])
    .flatMap(entry => [{ ...entry, colorScheme: 'light' }, { ...entry, colorScheme: 'dark' }]);

// the checks run at the same time, as many as maxConcurrency of the config, each in a page of its own. Loading
// storybook takes about as long as a check, so a page that is done shows the next story rather than closing.
describe.concurrent('accessibility', () => {
    let browser: Browser;
    // the pages that show no story being checked, by the color scheme they report. A page doesn't change its scheme:
    // what has a transition, like a button, would be checked while its colors still move.
    const idlePages: Record<ColorScheme, Page[]> = { light: [], dark: [] };

    beforeAll(async () => {
        browser = await chromium.launch();
    });

    afterAll(async () => {
        await browser.close();
    });

    // a context of its own for every page, so no two stories checked at the same time share a storage.
    async function openStory(id: string, colorScheme: ColorScheme): Promise<Page> {
        const idle: Page | undefined = idlePages[colorScheme].pop();
        if (idle != undefined) {
            await StorybookUtilities.switchStory(idle, id);
            return idle;
        }
        const page: Page = await (await browser.newContext({ colorScheme })).newPage();
        await StorybookUtilities.renderStory(page, id);
        return page;
    }

    // the same checks as the accessibility panel of storybook: everything except storybook's own elements. Only the
    // violations, which spares AXE collecting what passed.
    test.for(STORY_CHECKS)('$title: $name passes all AXE checks in $colorScheme mode', async (check, { expect }) => {
        const page: Page = await openStory(check.id, check.colorScheme);
        try {
            const results: AxeResults = await new AxeBuilder({ page })
                .options({ resultTypes: ['violations'] })
                .exclude(['.sb-wrapper', '#storybook-docs', '#storybook-highlights-root'])
                .disableRules(PAGE_LEVEL_RULES)
                .analyze();
            const violations: string[] = results.violations.flatMap(violation => violation.nodes.map(node => {
                return `${violation.id} on ${node.target.join(' ')}: ${node.failureSummary}`;
            }));
            expect(violations).toEqual([]);
        }
        finally {
            idlePages[check.colorScheme].push(page);
        }
    });
});