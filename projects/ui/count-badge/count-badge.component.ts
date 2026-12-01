import { Component, computed, inject, input, InputSignal, Signal } from '@angular/core';
import { BadgeColor } from '@service-soft/ui/badge';

import { CountBadgeConfig } from './count-badge-config.model';
import { COUNT_BADGE_CONFIG } from './count-badge-config.provider';
import { CountBadgePlacement } from './count-badge-placement.type';

// round for a single digit and as wide as it has to be for more, with a min-h instead of a fixed height, so it grows
// with the text. The transparent border keeps its shape in forced colors mode, which removes backgrounds.
const BASE_CLASSES: string = `
    inline-flex min-h-5 min-w-5 items-center justify-center rounded-full border border-transparent px-1.5 text-label-sm
`;

// on the corner it starts a little inside the end of its content and grows outwards, so more digits cover no more of
// the content.
const PLACEMENT_CLASSES: Record<CountBadgePlacement, string> = {
    inline: '',
    corner: 'absolute start-full -top-2 -ms-2.5'
};

// the filled colors of the badge: the on- color on its color, pairs whose contrast is checked, and the surface colors
// the other way round for neutral.
const COLOR_CLASSES: Record<BadgeColor, string> = {
    neutral: 'bg-on-surface text-surface',
    primary: 'bg-primary text-on-primary',
    secondary: 'bg-secondary text-on-secondary',
    error: 'bg-error text-on-error',
    success: 'bg-success text-on-success'
};

/**
 * A number on or next to something, like the pending tasks after a link of the navigation or the unread messages on the
 * icon of a bell: `<a ui-link routerLink="/tasks">Tasks <ui-count-badge [count]="3" label="3 open tasks" /></a>`.
 * It shows nothing at 0, and a count above max as max and a plus, like '99+'. Screen readers read the label instead
 * of the number, as part of the element around it. With `placement="corner"`, it shows on the top end corner of its
 * content: `<ui-count-badge placement="corner" [count]="3" label="3 unread"><svg … /></ui-count-badge>`.
 * Unset inputs fall back to the values provided with provideCountBadgeConfig.
 */
@Component({
    selector: 'ui-count-badge',
    templateUrl: './count-badge.component.html',
    host: {
        class: 'relative inline-flex items-center gap-1.5'
    }
})
export class CountBadgeComponent {
    private readonly config: CountBadgeConfig = inject(COUNT_BADGE_CONFIG);

    /**
     * The number to show. Nothing shows at 0 or below.
     */
    readonly count: InputSignal<number> = input.required<number>();

    /**
     * What screen readers read instead of the number, which says what it counts, like '3 pending approvals'. Give it the
     * whole count, also above max.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * The highest count it shows as a number. The default comes from provideCountBadgeConfig.
     */
    readonly max: InputSignal<number> = input<number>(this.config.max);

    /**
     * Its color. The default comes from provideCountBadgeConfig.
     */
    readonly color: InputSignal<BadgeColor> = input<BadgeColor>(this.config.color);

    /**
     * Where it shows: after its content, or on its top end corner. The default comes from provideCountBadgeConfig.
     */
    readonly placement: InputSignal<CountBadgePlacement> = input<CountBadgePlacement>(this.config.placement);

    /**
     * Whether there is a count to show.
     */
    protected readonly isShown: Signal<boolean> = computed(() => this.count() > 0);

    /**
     * The number it shows.
     */
    protected readonly text: Signal<string> = computed(() => this.count() > this.max() ? `${this.max()}+` : String(this.count()));

    /**
     * The tailwind classes of the badge.
     */
    protected readonly classes: Signal<string> = computed(() => {
        return [BASE_CLASSES, PLACEMENT_CLASSES[this.placement()], COLOR_CLASSES[this.color()]].join(' ');
    });
}