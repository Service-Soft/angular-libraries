/**
 * A logo in front of the text of an element, like the mark of a business in front of its name. It is decorative, as the
 * text names the element.
 */
export type NavLogo = {
    /**
     * The url of the image file.
     */
    url: string,
    /**
     * The width of the image in pixels, so the page doesn't shift once it loaded.
     */
    width: number,
    /**
     * The height of the image in pixels, so the page doesn't shift once it loaded.
     */
    height: number,
    /**
     * Whether it loads right away and before other images, like the logo of the navbar, which is at the top of every
     * page. Without, it loads once it nears the screen, like one in the footer.
     */
    priority?: boolean
};