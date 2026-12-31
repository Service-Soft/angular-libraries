import { Browser, BrowserType, chromium, firefox, Locator, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { StorybookUtilities } from './storybook.utilities';

// where the subject of the story starts its badges, and how long the pseudonym is.
const PSEUDONYM_START: number = 5;
const PSEUDONYM_END: number = 27;

/**
 * Where a badge is drawn, and where the native input draws the text it lies under.
 */
type BadgePosition = {
    /**
     * The left of the badge.
     */
    badge: number,
    /**
     * The left of its text in the native input.
     */
    text: number
};

// a real browser, as jsdom neither lays out text nor moves the cursor. Firefox as well, which wraps and scrolls inputs
// on its own.
describe.each<[string, BrowserType]>([['chromium', chromium], ['firefox', firefox]])('the badges of a text input in %s', (_, type) => {
    let browser: Browser;

    beforeAll(async () => {
        browser = await type.launch();
    });

    afterAll(async () => {
        await browser.close();
    });

    async function openSubject(page: Page): Promise<Locator> {
        await StorybookUtilities.renderStory(page, 'ui-input-string--badges');
        const subject: Locator = page.getByRole('textbox', { name: 'Subject' }).first();
        await subject.click();
        return subject;
    }

    // the left of the badge of [redacted], and of its text in the input: its padding, the width of the text before it
    // in the font of the input, and how far the input is scrolled.
    async function findRedactedPosition(page: Page): Promise<BadgePosition> {
        return await page.evaluate(() => {
            const host: Element | null = document.querySelector('ui-input-string');
            const input: HTMLInputElement | null | undefined = host?.querySelector('input');
            const badge: Element | undefined = [...host?.querySelectorAll('ui-input-text-badges span') ?? []]
                .find(span => span.textContent === '[redacted]');
            const context: CanvasRenderingContext2D | null = document.createElement('canvas').getContext('2d');
            if (input == undefined || badge == undefined || context == undefined) {
                throw new Error('The subject did not render.');
            }
            const style: CSSStyleDeclaration = getComputedStyle(input);
            context.font = style.font;
            const before: string = input.value.slice(0, input.value.indexOf('[redacted]'));
            const contentLeft: number = input.getBoundingClientRect().left + Number.parseFloat(style.borderLeftWidth)
                + Number.parseFloat(style.paddingLeft);
            return {
                badge: badge.getBoundingClientRect().left,
                text: contentLeft + context.measureText(before).width - input.scrollLeft
            };
        });
    }

    test('lie under their text, also once the input scrolled', async () => {
        const page: Page = await browser.newPage();
        const subject: Locator = await openSubject(page);

        const start: BadgePosition = await findRedactedPosition(page);
        await page.keyboard.press('End');
        await expect.poll(() => subject.evaluate((input: HTMLInputElement) => input.scrollLeft)).toBeGreaterThan(0);
        // the badges follow the scroll in the next render.
        await expect.poll(async () => {
            const end: BadgePosition = await findRedactedPosition(page);
            return Math.abs(end.badge - end.text);
        }).toBeLessThan(1);
        const end: BadgePosition = await findRedactedPosition(page);

        expect(Math.abs(start.badge - start.text)).toBeLessThan(1);
        expect(end.badge).toBeLessThan(start.badge);
        await page.close();
    });

    test('are passed over by the cursor and the selection, and deleted as a whole', async () => {
        const page: Page = await browser.newPage();
        const subject: Locator = await openSubject(page);
        const selection: () => Promise<number[]> = async () => await subject.evaluate((input: HTMLInputElement) => {
            return [input.selectionStart ?? -1, input.selectionEnd ?? -1];
        });
        await page.keyboard.press('Home');
        for (let step: number = 0; step < PSEUDONYM_START; step++) {
            await page.keyboard.press('ArrowRight');
        }

        await page.keyboard.press('ArrowRight');
        expect(await selection()).toEqual([PSEUDONYM_END, PSEUDONYM_END]);
        await page.keyboard.press('ArrowLeft');
        expect(await selection()).toEqual([PSEUDONYM_START, PSEUDONYM_START]);
        await page.keyboard.press('Shift+ArrowRight');
        expect(await selection()).toEqual([PSEUDONYM_START, PSEUDONYM_END]);
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Backspace');
        await page.keyboard.type('Ada');

        expect(await subject.inputValue()).toBe('Call Ada at [redacted] about the order of last week');
        // the badges follow the text in the next render.
        await expect.poll(() => page.locator('ui-input-string').first()
            .locator('ui-input-text-badges span[class]:not([class=""])')
            .allTextContents())
            .toEqual(['[redacted]']);
        await page.close();
    });

    test('move with the text of a textarea as it scrolls', async () => {
        const page: Page = await browser.newPage();
        await StorybookUtilities.renderStory(page, 'ui-input-textarea--badges');
        const note: Locator = page.getByRole('textbox', { name: 'Note' }).first();

        const scrollTop: number = await note.evaluate((textarea: HTMLTextAreaElement) => {
            textarea.scrollTop = textarea.scrollHeight;
            return textarea.scrollTop;
        });

        expect(scrollTop).toBeGreaterThan(0);
        await expect.poll(() => page.locator('ui-input-textarea').first()
            .locator('ui-input-text-badges > div')
            .evaluate(text => {
                return getComputedStyle(text).translate;
            })).toBe(`0px -${scrollTop}px`);
        await page.close();
    });
});