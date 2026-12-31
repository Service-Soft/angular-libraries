import { Component, computed, HostAttributeToken, inject, input, InputSignal, InputSignalWithTransform, LOCALE_ID, Signal } from '@angular/core';
import { BreakpointUtilities, ResponsiveValue } from '@service-soft/ui/breakpoint';
import { LINK_CONFIG } from '@service-soft/ui/link';
import { RATING_CONFIG, RatingComponent, RatingUtilities } from '@service-soft/ui/rating';

import { RatingBadgeConfig } from './rating-badge-config.model';
import { RATING_BADGE_CONFIG } from './rating-badge-config.provider';
import { RatingBadgeLogo } from './rating-badge-logo.model';
import { RatingBadgeVariant } from './rating-badge-variant.type';

const BASE_CLASSES: string = `
    inline-flex cursor-pointer items-center bg-surface text-on-surface transition
    focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary
`;

/**
 * What a badge shows: the pill in a line, the card with the value large next to the stars, or either compact, in two
 * lines without the value.
 */
type RatingBadgeLayout = RatingBadgeVariant | 'compact';

// the pill is raised like a card, so it stands out on a picture as well; hovering raises it one level more. The card
// lies flat on the surface with an outline, like the outlined card, and rises when hovered. Compact, either is in a
// smaller text, as its two lines are taller, and closer to its logo, which fills its height. The transparent border of
// the pill keeps its shape in forced colors mode, which removes shadows and backgrounds.
// The link itself has the shape and the shadow, and what it shows the border, the size and the text, as compact can
// differ by the width of the screen: then what it shows is there once for each width, and the link only once. The link
// is exactly as large as what it shows, so its focus ring and shadow sit where they did on the border.
const VARIANT_CLASSES: Record<RatingBadgeVariant, string> = {
    pill: 'rounded-rating-badge shadow-1 hover:shadow-2 active:shadow-1',
    card: 'rounded-card hover:shadow-1 active:shadow-none'
};

const CONTENT_CLASSES: Record<RatingBadgeVariant, Record<'regular' | 'compact', string>> = {
    pill: {
        regular: 'inline-flex min-h-10 items-center gap-2 rounded-rating-badge border border-transparent px-3 py-1 text-label-lg',
        compact: 'inline-flex min-h-12 items-center rounded-rating-badge border border-transparent py-1.5 ps-2 pe-3 text-label'
    },
    card: {
        regular: 'inline-flex min-h-16 items-center gap-3 rounded-card border border-outline-variant px-4 py-3 text-body',
        compact: 'inline-flex min-h-12 items-center rounded-card border border-outline-variant py-1.5 ps-2 pe-3 text-label'
    }
};

/**
 * What a badge shows in a range of widths of the screen.
 */
type RatingBadgeContent = {
    /**
     * Its tailwind classes, which hide it outside of its range.
     */
    classes: string,
    /**
     * Its variant, or the two lines of compact for either.
     */
    layout: RatingBadgeLayout
};

/**
 * A link to the ratings of a site, like the reviews on Google, which shows the logo of the site, the rating as stars
 * and its value: `<a ui-rating-badge href="https://…" target="_blank" [value]="4.4">`. It stays your own link, so href,
 * target and routerLink work as on any link. Screen readers read the name of the site and the rating, like
 * 'Google, 4.4 out of 5 stars', the number of reviews when it is set, and that it opens in a new tab, when it has a
 * static target="_blank". The variant card shows the rating more prominently, with the value large next to the stars,
 * and compact puts either in two lines, with the number of reviews below the stars and without the value.
 * Unset inputs fall back to the values provided with provideRatingBadgeConfig, max to the one of provideRatingConfig.
 */
@Component({
    selector: 'a[ui-rating-badge]',
    templateUrl: './rating-badge.component.html',
    imports: [RatingComponent],
    host: {
        '[class]': 'classes()'
    }
})
export class RatingBadgeComponent {
    private readonly config: RatingBadgeConfig = inject(RATING_BADGE_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The rating, from 0 to max, like 4.4.
     */
    readonly value: InputSignal<number> = input.required<number>();

    /**
     * How many stars there are. The default comes from provideRatingConfig.
     */
    readonly max: InputSignal<number> = input<number>(inject(RATING_CONFIG).max);

    /**
     * How many reviews the rating is made of, which shows next to it. Left out when undefined.
     */
    readonly count: InputSignal<number | undefined> = input<number>();

    /**
     * The logo of the site the rating is from. The default comes from provideRatingBadgeConfig, which is Google.
     */
    readonly logo: InputSignal<RatingBadgeLogo> = input<RatingBadgeLogo>(this.config.logo);

    /**
     * How the badge looks: a pill, or a card with the value large next to the stars. The default comes from
     * provideRatingBadgeConfig, which is pill.
     */
    readonly variant: InputSignal<RatingBadgeVariant> = input<RatingBadgeVariant>(this.config.variant);

    /**
     * Whether the badge is in two lines, with the number of reviews below the stars and the logo as high as both,
     * without the value, which screen readers read with the stars. Narrow enough for two next to each other on a phone.
     * Also by the width of the screen, like `{ default: true, md: false }` for compact badges on a phone only. The
     * default comes from provideRatingBadgeConfig.
     */
    readonly compact: InputSignalWithTransform<ResponsiveValue<boolean>, ResponsiveValue<boolean> | string | null | undefined> = input(
        this.config.compact,
        { transform: BreakpointUtilities.resolveBooleanAttribute }
    );

    /**
     * The tailwind classes of the badge.
     */
    protected readonly classes: Signal<string> = computed(() => `${BASE_CLASSES} ${VARIANT_CLASSES[this.variant()]}`);

    /**
     * What the badge shows for each range of widths of the screen in which compact stays the same, only one of them
     * shown. One for every width, unless compact differs by breakpoint.
     */
    protected readonly contents: Signal<RatingBadgeContent[]> = computed(() => {
        return BreakpointUtilities.resolveSegments(this.compact()).map(segment => {
            const compact: boolean = BreakpointUtilities.resolveValue(this.compact(), segment.from);
            return {
                classes: `${CONTENT_CLASSES[this.variant()][compact ? 'compact' : 'regular']} ${segment.classes}`,
                layout: compact ? 'compact' : this.variant()
            };
        });
    });

    /**
     * The value as it shows, like '4.4'.
     */
    protected readonly formattedValue: Signal<string> = computed(() => RatingUtilities.formatValue(this.value(), this.locale));

    /**
     * The number of reviews as it shows, like '40 reviews', or undefined without a count.
     */
    protected readonly countLabel: Signal<string | undefined> = computed(() => {
        const count: number | undefined = this.count();
        return count == undefined ? undefined : this.config.countLabel(count);
    });

    /**
     * The number of reviews in brackets as it shows on a pill, like '(1,234)', or undefined without a count.
     */
    protected readonly bracketedCount: Signal<string | undefined> = computed(() => {
        const count: number | undefined = this.count();
        return count == undefined ? undefined : `(${RatingUtilities.formatCount(count, this.locale)})`;
    });

    // the badge is no ui-link, which follows a bound target as well, but it says the same about a new tab. Ratings link
    // to one site, so a static target is enough.
    /**
     * Whether the link opens in a new tab.
     */
    protected readonly opensNewTab: boolean = inject(new HostAttributeToken('target'), { optional: true }) === '_blank';

    /**
     * Read after the rating when the link opens in a new tab.
     */
    protected readonly newTabLabel: string = inject(LINK_CONFIG).newTabLabel;
}