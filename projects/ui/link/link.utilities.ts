import { Location } from '@angular/common';

import { LinkAppearance } from './link-appearance.type';

// icons are sized in em like in buttons, so they grow with the text. A button drawn as a link starts its text at the
// start, like a link does. A link to a phone number keeps it on one line, by its href rather than by reading it, which
// a bound href only allows in the browser, so it holds on a page rendered on the server as well.
const BASE_CLASSES: string = `
    cursor-pointer text-start
    [&[href^='tel:']]:whitespace-nowrap
    focus-visible:outline-2 focus-visible:outline-primary
    disabled:cursor-default disabled:opacity-50
    [&_svg]:size-[1.25em] [&_svg]:shrink-0
`;

// colored text on a surface hovers and is pressed with its tint behind it. The current page is underlined in a
// navigation, so it stands out by more than its color, and drawn as text inside text, like the last step of breadcrumbs.
// An item of a navigation or a menu is at least 40px high, like a button; plain and subtle keep the color and the font of what is
// around it, and is at least 24px high, a target that can be hit. The focus ring of a menu item is inside of it, where
// the edge of the menu doesn't cut it off.
const APPEARANCE_CLASSES: Record<LinkAppearance, string> = {
    inline: `
        rounded-link text-primary underline decoration-1 underline-offset-2
        hover:decoration-2
        focus-visible:outline-offset-2
        aria-[current=page]:text-on-surface aria-[current=page]:no-underline
    `,
    nav: `
        min-h-10 items-center gap-2 rounded-link px-3 py-2 text-label text-primary no-underline transition
        hover:bg-primary-tint
        focus-visible:outline-offset-2
        active:bg-primary-tint-pressed
        aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-4
    `,
    // like nav, but the current page is a pill in the tint behind its text, a checked pair, and bold, so it stands out by
    // more than its color. Forced colors mode removes the tint, so there it is underlined instead.
    'nav-pill': `
        min-h-10 items-center gap-2 rounded-full px-4 py-2 text-label text-primary no-underline transition
        hover:bg-primary-tint
        focus-visible:outline-offset-2
        active:bg-primary-tint-pressed
        aria-[current=page]:bg-primary-tint aria-[current=page]:font-semibold
        aria-[current=page]:hover:bg-primary-tint-pressed
        forced-colors:aria-[current=page]:underline forced-colors:aria-[current=page]:underline-offset-4
    `,
    plain: 'min-h-6 items-center gap-2 rounded-link no-underline focus-visible:outline-offset-2',
    // like plain, but its text is underlined on hover, which says it is a link where its color doesn't.
    subtle: `
        min-h-6 items-center gap-2 rounded-link no-underline decoration-1 underline-offset-2
        hover:underline
        focus-visible:outline-offset-2
    `,
    menu: `
        min-h-10 items-center gap-3 px-4 py-2 text-body text-on-surface no-underline transition
        hover:bg-surface-container
        focus-visible:-outline-offset-2
    `,
    // the current page is filled like a pressed toggle button, so it stands out by its shape as well, under its on-
    // color, and hovers with -hover: checked pairs. Its border turns transparent, which forced colors mode still draws,
    // where the fill is gone, so there it is underlined instead.
    pill: `
        min-h-10 items-center gap-2 rounded-link-pill border border-outline-variant px-4 py-2 text-label text-primary no-underline
        transition
        hover:bg-primary-tint
        focus-visible:outline-offset-2
        active:bg-primary-tint-pressed
        aria-[current=page]:border-transparent aria-[current=page]:bg-primary aria-[current=page]:text-on-primary
        aria-[current=page]:hover:bg-primary-hover
        aria-[current=page]:active:bg-primary-pressed
        forced-colors:aria-[current=page]:underline forced-colors:aria-[current=page]:underline-offset-4
    `,
    // like an underlined tab of ui-tabs in the primary color: the current page is marked by a bar below it, so color is
    // never the only cue, and forced colors mode, which draws every border, still shows it. It sits on the line of its
    // row, which draws the border below. The focus ring is inside, as the row scrolls and would cut it. The text of an
    // element with data-text keeps the width of its bold copy below it, so the tabs after it don't move as each page
    // marks another one.
    tab: `
        -mb-px min-h-10 items-center gap-2 border-b-2 border-transparent px-4 py-2 text-label text-on-surface-variant no-underline
        transition-colors
        hover:bg-surface-container hover:text-on-surface
        focus-visible:-outline-offset-2
        aria-[current=page]:border-primary aria-[current=page]:bg-primary-tint aria-[current=page]:font-semibold
        aria-[current=page]:text-primary
        aria-[current=page]:hover:bg-primary-tint-pressed aria-[current=page]:hover:text-primary
        [&_[data-text]]:inline-flex [&_[data-text]]:flex-col [&_[data-text]]:items-center
        [&_[data-text]]:after:invisible [&_[data-text]]:after:h-0 [&_[data-text]]:after:overflow-hidden [&_[data-text]]:after:font-semibold
        [&_[data-text]]:after:content-[attr(data-text)]
    `,
    // like the tab of a folder: the current page is in surface, the color of the section below the row, which it leads
    // into, with rounded top corners and in bold, so it stands out by its shape and weight, not by color alone. The
    // others are text on the section they sit on. Forced colors mode drops the fill, so there it is underlined. The
    // focus ring is inside, as the row scrolls and would cut it, and data-text keeps the width like for a tab. In a
    // ui-section-end with a border or a shadow, the current one has them as well, open or cut off at the bottom, where
    // it opens into the section below. Its border fades in from transparent: without a color of its own, it would fade
    // from the text color, a dark frame for a moment as it becomes the current one.
    folder: `
        min-h-12 items-center gap-2 rounded-t-link-folder border-transparent px-5 py-3 text-label text-on-surface-variant no-underline
        transition-colors
        hover:bg-primary-tint hover:text-on-surface
        focus-visible:-outline-offset-2
        aria-[current=page]:bg-surface aria-[current=page]:font-semibold aria-[current=page]:text-on-surface
        aria-[current=page]:hover:bg-surface
        forced-colors:aria-[current=page]:underline forced-colors:aria-[current=page]:underline-offset-4
        group-data-[border]/section-end:aria-[current=page]:border group-data-[border]/section-end:aria-[current=page]:border-b-0
        group-data-[border]/section-end:aria-[current=page]:border-outline-variant
        group-data-[shadow]/section-end:aria-[current=page]:shadow-link-folder
        group-data-[shadow]/section-end:aria-[current=page]:[clip-path:inset(-1rem_-1rem_0_-1rem)]
        [&_[data-text]]:inline-flex [&_[data-text]]:flex-col [&_[data-text]]:items-center
        [&_[data-text]]:after:invisible [&_[data-text]]:after:h-0 [&_[data-text]]:after:overflow-hidden [&_[data-text]]:after:font-semibold
        [&_[data-text]]:after:content-[attr(data-text)]
    `
};

// how it sits in the layout: in the flow of the text, next to others, or over the full width, like in a drawer.
const DISPLAY_CLASSES: Record<'text' | 'item' | 'block', string> = {
    text: 'inline',
    item: 'inline-flex',
    block: 'flex w-full'
};

/**
 * Utilities for links: their look, for components that draw an element of their own like a link, such as the items
 * of a menu, and the hrefs of links that call, write or message someone.
 */
export abstract class LinkUtilities {
    /**
     * Gets the classes that draw an element like a link.
     * @param appearance - How it looks.
     * @param block - Whether it takes the full width. A menu item always does.
     * @returns The classes.
     */
    static getClasses(appearance: LinkAppearance, block: boolean): string {
        const display: keyof typeof DISPLAY_CLASSES = block || appearance === 'menu' ? 'block' : appearance === 'inline' ? 'text' : 'item';
        return `${BASE_CLASSES} ${APPEARANCE_CLASSES[appearance]} ${DISPLAY_CLASSES[display]}`;
    }

    /**
     * Whether a link leads to another site: a web address with another origin than the page.
     * @param href - The href of the link, or null for none.
     * @param origin - The origin of the page, like 'https://example.com'.
     * @returns Whether it leads to another site. A relative path, a fragment, mailto: or tel: don't.
     */
    // resolved against the origin, so a relative path or a protocol-relative '//other.com' reads like the browser does.
    static isExternal(href: string | null, origin: string): boolean {
        if (href == undefined || !URL.canParse(href, origin)) {
            return false;
        }
        const url: URL = new URL(href, origin);
        return (url.protocol === 'http:' || url.protocol === 'https:') && url.origin !== origin;
    }

    /**
     * Resolves the href of a link to an element of the current page, like a heading or a footnote.
     * @param location - The Location of the app.
     * @param fragment - The id of the element, without the '#'.
     * @returns The path of the current page with the fragment, like '/legal/privacy#cookies'.
     */
    // a plain '#cookies' resolves against the <base href> of an Angular app, which leads to the start page instead.
    static resolveFragmentHref(location: Location, fragment: string): string {
        return location.prepareExternalUrl(`${location.path()}#${encodeURIComponent(fragment)}`);
    }

    /**
     * Resolves the href of a link that calls a phone number, like 'tel:+4922341234' for '+49 (0) 2234 12 34'. Show the
     * number as it is written, and link it with this: phones dial the digits only.
     * @param phone - The number as it is written, like '+49 2234 12 34' or '02234 12 34'.
     * @returns The tel: href.
     */
    static resolvePhoneHref(phone: string): string {
        return `tel:${this.resolveDialledNumber(phone)}`;
    }

    /**
     * Resolves the href of a link that writes an email.
     * @param email - The address, like 'info@example.com'.
     * @returns The mailto: href.
     */
    static resolveEmailHref(email: string): string {
        return `mailto:${email.trim()}`;
    }

    /**
     * Resolves the href of a link that opens a chat on WhatsApp, like 'https://wa.me/491711234567' for
     * '+49 171 1234567'. WhatsApp only knows numbers with their country code, so give it as '+49 …' or '0049 …'.
     * @param phone - The number as it is written, with its country code.
     * @returns The https://wa.me href.
     */
    static resolveWhatsAppHref(phone: string): string {
        // wa.me takes the international number without the + or the 00 before it.
        return `https://wa.me/${this.resolveDialledNumber(phone).replace(/^\+/, '')}`;
    }

    // the digits a phone dials: an international number written as '+49 (0) 2234' drops the trunk prefix in the
    // parentheses, which is only dialled from within the country, and '0049' is the same as '+49'.
    private static resolveDialledNumber(phone: string): string {
        const international: boolean = /^\s*(\+|00)/.test(phone);
        const digits: string = (international ? phone.replaceAll('(0)', '') : phone).replaceAll(/\D/g, '');
        return international ? `+${digits.replace(/^00/, '')}` : digits;
    }
}