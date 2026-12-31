import { Browser, chromium, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { StorybookUtilities } from './storybook.utilities';

/**
 * The space around the end of a section, in pixels.
 */
type EndSpacing = {
    /**
     * From the content of its own section to the end.
     */
    above: number,
    /**
     * From the end to the bottom edge of its section, where the next section starts.
     */
    toNextSection: number,
    /**
     * From the end to the content of the next section.
     */
    below: number
};

/**
 * How the line between two sections looks, and the current tab on it.
 */
type Separation = {
    /**
     * The width and the style of the bottom border of the section.
     */
    line: string,
    /**
     * The widths of the borders of the current tab: top, right, bottom and left.
     */
    tabBorders: string[],
    /**
     * Whether the tab is outlined in the color of the line.
     */
    tabColor: boolean,
    /**
     * From the bottom of the tab to the bottom of the section, in pixels.
     */
    tabOverLine: number
};

/**
 * The shadows between two sections, as computed.
 */
type Shadows = {
    /**
     * The box-shadow of the section with the end.
     */
    section: string,
    /**
     * The box-shadow of the current tab.
     */
    tab: string,
    /**
     * The clip-path of the current tab.
     */
    tabClip: string,
    /**
     * From the top of the scrolling row to the top of the tab, in pixels.
     */
    spaceAboveTab: number
};

// a real browser, because jsdom has no layout, and only the styles show whether tailwind made every class.
describe('the end of a section in the browser', () => {
    let browser: Browser;

    beforeAll(async () => {
        browser = await chromium.launch();
    });

    afterAll(async () => {
        await browser.close();
    });

    test('sits on the bottom edge of its section, closer to the content of the next section than to its own', async () => {
        const page: Page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
        await StorybookUtilities.renderStory(page, 'navigation-secondary-nav--folder');
        const spacing: EndSpacing = await page.evaluate(() => {
            const [first, second] = [...document.querySelectorAll('ui-section > section')];
            // the tabs, which the row of the navigation has space for a shadow above
            const end: DOMRect = document.querySelector('ngx-secondary-nav a')?.getBoundingClientRect() ?? new DOMRect();
            const ownContent: DOMRect = first?.querySelector('hgroup')?.parentElement?.getBoundingClientRect() ?? new DOMRect();
            const nextContent: DOMRect = second?.querySelector('hgroup')?.getBoundingClientRect() ?? new DOMRect();
            return {
                above: end.top - ownContent.bottom,
                toNextSection: (first?.getBoundingClientRect().bottom ?? 0) - end.bottom,
                below: nextContent.top - end.bottom
            };
        });
        await page.close();

        // the gap of the section and --spacing-section-end, 2rem each at this width, and only --spacing-section-end below
        expect(spacing).toEqual({ above: 64, toNextSection: 0, below: 32 });
    });

    test('with a border, separates the sections by a line that the current tab is outlined in and opens into', async () => {
        const page: Page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
        await StorybookUtilities.renderStory(page, 'navigation-secondary-nav--folder-with-border');
        // the colors of a tab fade, also into the ones it starts with
        await page.evaluate(async () => Promise.all(document.getAnimations().map(async animation => animation.finished)));
        const separation: Separation = await page.evaluate(() => {
            const section: Element | null = document.querySelector('ui-section > section');
            const tab: Element | null = document.querySelector('ngx-secondary-nav a[aria-current="page"]');
            const sectionStyle: CSSStyleDeclaration = getComputedStyle(section ?? document.body);
            const tabStyle: CSSStyleDeclaration = getComputedStyle(tab ?? document.body);
            return {
                line: `${sectionStyle.borderBottomWidth} ${sectionStyle.borderBottomStyle}`,
                tabBorders: [tabStyle.borderTopWidth, tabStyle.borderRightWidth, tabStyle.borderBottomWidth, tabStyle.borderLeftWidth],
                tabColor: tabStyle.borderTopColor === sectionStyle.borderBottomColor,
                tabOverLine: (section?.getBoundingClientRect().bottom ?? 0) - (tab?.getBoundingClientRect().bottom ?? 0)
            };
        });
        await page.close();

        // the tab reaches over the line, so its fill covers it below itself
        expect(separation).toEqual({ line: '1px solid', tabBorders: ['1px', '1px', '0px', '1px'], tabColor: true, tabOverLine: 0 });
    });

    test('with a shadow, lets the next section cast one onto the section, which the current tab rises out of', async () => {
        const page: Page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
        await StorybookUtilities.renderStory(page, 'navigation-secondary-nav--folder-with-shadow');
        const shadows: Shadows = await page.evaluate(() => {
            const section: Element | null = document.querySelector('ui-section > section');
            const tab: Element | null = document.querySelector('ngx-secondary-nav a[aria-current="page"]');
            const row: Element | null = document.querySelector('ngx-secondary-nav ul');
            return {
                section: getComputedStyle(section ?? document.body).boxShadow,
                tab: getComputedStyle(tab ?? document.body).boxShadow,
                tabClip: getComputedStyle(tab ?? document.body).clipPath,
                // the scrolling row would cut off the shadow above the tab without space for it
                spaceAboveTab: (tab?.getBoundingClientRect().top ?? 0) - (row?.getBoundingClientRect().top ?? 0)
            };
        });
        await page.close();

        expect(shadows.section).toContain('inset');
        expect(shadows.tab).not.toBe('none');
        expect(shadows.tabClip).toContain('inset');
        expect(shadows.spaceAboveTab).toBe(8);
    });
});