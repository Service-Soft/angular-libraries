/**
 * An item of a category overview, like a treatment of a dental practice.
 */
export type CategoryOverviewItem = {
    /**
     * What it is called, like 'Professional teeth cleaning'.
     */
    title: string,
    /**
     * What it is, below the title.
     */
    text?: string,
    /**
     * The route of the app the item leads to, like a page of its own: '/anxious-patients'. Its title is then a link,
     * and the whole card is its target.
     */
    routerLink?: string
};