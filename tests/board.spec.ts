import { Browser, chromium, Locator, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { StorybookUtilities } from './storybook.utilities';

/**
 * Gets the cards of a column of the board, by what they show.
 * @param page - The page of the story.
 * @param column - The name of the column.
 * @returns The texts of the links of its cards.
 */
async function findCards(page: Page, column: string): Promise<string[]> {
    return await page.getByRole('list', { name: column }).locator(':scope > li a')
        .allTextContents();
}

// a real browser, because jsdom has no layout, which dragging with the cdk needs.
describe('board in the browser', () => {
    let browser: Browser;

    beforeAll(async () => {
        browser = await chromium.launch();
    });

    afterAll(async () => {
        await browser.close();
    });

    test('moves a card into another column by dragging its handle, and announces where it went', async () => {
        const page: Page = await browser.newPage();
        await StorybookUtilities.renderStory(page, 'ui-board--default');
        const handle: Locator = page.getByRole('button', { name: 'Move Sample Corp' });
        const target: Locator = page.getByRole('list', { name: 'Won' });
        const from: { x: number, y: number, width: number, height: number } | null = await handle.boundingBox();
        const to: { x: number, y: number, width: number, height: number } | null = await target.boundingBox();

        await page.mouse.move((from?.x ?? 0) + ((from?.width ?? 0) / 2), (from?.y ?? 0) + ((from?.height ?? 0) / 2));
        await page.mouse.down();
        // the cdk starts a drag after the pointer moved a few pixels, and sorts by where it is on each move
        await page.mouse.move((from?.x ?? 0) + 20, (from?.y ?? 0) + 20, { steps: 5 });
        await page.mouse.move((to?.x ?? 0) + ((to?.width ?? 0) / 2), (to?.y ?? 0) + 20, { steps: 10 });
        await page.mouse.up();

        await expect.poll(() => findCards(page, 'Won')).toEqual(['Sample Corp']);
        expect(await findCards(page, 'Lead')).toEqual(['Example Ltd.']);
        expect(await page.locator('ui-board [role="status"]').textContent()).toBe('Sample Corp moved to Won, position 1 of 1.');
        await page.close();
    });

    test('moves a card with alt and the arrow keys on its handle, which keeps the focus', async () => {
        const page: Page = await browser.newPage();
        await StorybookUtilities.renderStory(page, 'ui-board--default');
        await page.getByRole('button', { name: 'Move Example Ltd.' }).focus();

        // to the same place of the column after it, the first
        await page.keyboard.press('Alt+ArrowRight');
        await expect.poll(() => findCards(page, 'Offer sent')).toEqual(['Example Ltd.', 'Miller & Sons']);
        await page.keyboard.press('Alt+ArrowDown');
        await expect.poll(() => findCards(page, 'Offer sent')).toEqual(['Miller & Sons', 'Example Ltd.']);

        expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Move Example Ltd.');
        expect(await page.locator('ui-board [role="status"]').textContent()).toBe('Example Ltd. moved to Offer sent, position 2 of 2.');
        await page.close();
    });
});