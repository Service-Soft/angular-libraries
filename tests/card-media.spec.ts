import { Browser, chromium, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { StorybookUtilities } from './storybook.utilities';

/**
 * Where a media is on its card: how far each of its edges is from the inner edge of the card, in pixels, and the radii
 * of its corners.
 */
type MediaBox = {
    /**
     * The distance to the start edge of the card.
     */
    start: number,
    /**
     * The distance to the top edge of the card.
     */
    top: number,
    /**
     * The distance to the end edge of the card.
     */
    end: number,
    /**
     * The distance to the bottom edge of the card.
     */
    bottom: number,
    /**
     * The radius of the corners of the card.
     */
    cardRadius: string,
    /**
     * The radii of the corners of the media: start start, start end, end start and end end.
     */
    radii: string[]
};

// a real browser, because jsdom has no layout, and only the styles show whether tailwind made every class.
describe('card media in the browser', () => {
    let browser: Browser;

    beforeAll(async () => {
        browser = await chromium.launch();
    });

    afterAll(async () => {
        await browser.close();
    });

    // the media of every card of the story, in the order of the page.
    async function findMediaBoxes(id: string): Promise<MediaBox[]> {
        const page: Page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
        await StorybookUtilities.renderStory(page, id);
        return page.locator('ui-card-media').evaluateAll(medias => medias.map(media => {
            const card: Element | null = media.closest('ui-card');
            const cardRect: DOMRect = card?.getBoundingClientRect() ?? new DOMRect();
            const mediaRect: DOMRect = media.getBoundingClientRect();
            const style: CSSStyleDeclaration = getComputedStyle(media);
            // the border of the card is inside of its box, so the media goes up to the border
            const border: number = card == undefined ? 0 : card.clientLeft;
            return {
                start: Math.round(mediaRect.left - cardRect.left - border),
                top: Math.round(mediaRect.top - cardRect.top - border),
                end: Math.round(cardRect.right - border - mediaRect.right),
                bottom: Math.round(cardRect.bottom - border - mediaRect.bottom),
                cardRadius: card == undefined ? '' : getComputedStyle(card).borderStartStartRadius,
                radii: [style.borderStartStartRadius, style.borderStartEndRadius, style.borderEndStartRadius, style.borderEndEndRadius]
            };
        }));
    }

    test('puts the media of a card up to its top edges, in its top corners, with the padding of the card below it', async () => {
        const [media] = await findMediaBoxes('ui-card--media');

        expect(media).toMatchObject({ start: 0, top: 0, end: 0 });
        expect(media?.bottom).toBeGreaterThan(0);
        expect(media?.radii).toEqual([media?.cardRadius, media?.cardRadius, '0px', '0px']);
    });

    test('puts the image of a horizontal article card up to its start, top and bottom edges once it is wide, above the text once it is narrow', async () => {
        const [wide, narrow] = await findMediaBoxes('ui-article-card--horizontal');

        expect(wide).toMatchObject({ start: 0, top: 0, bottom: 0 });
        expect(wide?.end).toBeGreaterThan(0);
        expect(wide?.radii).toEqual([wide?.cardRadius, '0px', wide?.cardRadius, '0px']);
        expect(narrow).toMatchObject({ start: 0, top: 0, end: 0 });
        expect(narrow?.radii).toEqual([narrow?.cardRadius, narrow?.cardRadius, '0px', '0px']);
    });

    test('puts the image of a showcase card up to its top edges', async () => {
        const [media] = await findMediaBoxes('ui-showcase-card--playground');

        expect(media).toMatchObject({ start: 0, top: 0, end: 0 });
        expect(media?.radii).toEqual([media?.cardRadius, media?.cardRadius, '0px', '0px']);
    });
});