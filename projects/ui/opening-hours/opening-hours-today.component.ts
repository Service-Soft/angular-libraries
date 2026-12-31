import { afterNextRender, Component, computed, DestroyRef, inject, input, InputSignal, LOCALE_ID, signal, Signal, WritableSignal } from '@angular/core';

import { OpeningHoursConfig } from './opening-hours-config.model';
import { OPENING_HOURS_CONFIG } from './opening-hours-config.provider';
import { OpeningHoursDay } from './opening-hours-day.model';
import { OpeningHoursMoment } from './opening-hours-moment.model';
import { OpeningHoursShownRange } from './opening-hours-shown-range.model';
import { OpeningHoursState } from './opening-hours-state.type';
import { OpeningHoursUtilities } from './opening-hours.utilities';

// the status and the day that is today change while the page is open, at the latest on the next minute.
const MINUTE: number = 60_000;

// the dot of the status of ui-opening-hours. Its transparent border keeps it in forced colors mode, which removes
// backgrounds. The text says the same, so its color is no cue of its own.
const STATUS_CLASSES: Record<Exclude<OpeningHoursState, 'unknown'>, string> = {
    open: 'size-2.5 shrink-0 rounded-full border border-transparent bg-success',
    closed: 'size-2.5 shrink-0 rounded-full border border-transparent bg-outline'
};

/**
 * Today's opening hours in one line, with whether the business is open now, like in a bar below the navbar:
 * `<ui-opening-hours-today timeZone="Europe/Berlin" [week]="week" />` shows 'Open now · Today 8:00 AM – 12:00 PM,
 * 2:00 – 6:00 PM'. It takes the same week as ui-opening-hours, whose texts it shares. It is known in the browser only,
 * in the time zone of the business: a page rendered on the server leaves it empty, so a page built ahead of time never
 * shows a day that has passed. Unset inputs fall back to the values provided with provideOpeningHoursConfig.
 */
@Component({
    selector: 'ui-opening-hours-today',
    templateUrl: './opening-hours-today.component.html',
    host: {
        // cuts off the dot before today where today wraps to a line of its own, see the template
        class: 'inline-flex min-w-0 overflow-hidden'
    }
})
export class OpeningHoursTodayComponent {
    private readonly config: OpeningHoursConfig = inject(OPENING_HOURS_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    // undefined on the server and while hydrating: a page built ahead of time would show the day it was built on.
    private readonly now: WritableSignal<Date | undefined> = signal(undefined);

    /**
     * The opening hours of the days of the week, the ones of ui-opening-hours. Days it leaves out are closed.
     */
    readonly week: InputSignal<OpeningHoursDay[]> = input.required<OpeningHoursDay[]>();

    /**
     * The time zone of the business, like 'Europe/Berlin', which today and the status are in. The default comes from
     * provideOpeningHoursConfig, the one of the browser while it is undefined.
     */
    readonly timeZone: InputSignal<string | undefined> = input<string | undefined>(this.config.timeZone);

    /**
     * The texts, which the app provides with provideOpeningHoursConfig.
     */
    protected readonly labels: OpeningHoursConfig = this.config;

    /**
     * Today and the time in the time zone of the business, undefined before it is known in the browser.
     */
    protected readonly moment: Signal<OpeningHoursMoment | undefined> = computed(() => {
        const now: Date | undefined = this.now();
        return now == undefined ? undefined : OpeningHoursUtilities.resolveMoment(now, this.timeZone());
    });

    /**
     * The times of today, empty when it is closed all day.
     */
    protected readonly ranges: Signal<OpeningHoursShownRange[]> = computed(() => {
        const moment: OpeningHoursMoment | undefined = this.moment();
        return moment == undefined ? [] : OpeningHoursUtilities.resolveDayRanges(this.week(), moment.weekday, this.locale);
    });

    /**
     * Whether it is open now.
     */
    protected readonly open: Signal<boolean> = computed(() => {
        const moment: OpeningHoursMoment | undefined = this.moment();
        return moment != undefined && OpeningHoursUtilities.isOpen(this.week(), moment);
    });

    /**
     * The tailwind classes of the dot before the status.
     */
    protected readonly statusClasses: Signal<string> = computed(() => STATUS_CLASSES[this.open() ? 'open' : 'closed']);

    constructor() {
        const destroyRef: DestroyRef = inject(DestroyRef);
        // only in the browser, once the page is hydrated: what the server rendered matches the first render there.
        afterNextRender(() => {
            this.now.set(new Date());
            const interval: ReturnType<typeof setInterval> = setInterval(() => this.now.set(new Date()), MINUTE);
            destroyRef.onDestroy(() => clearInterval(interval));
        });
    }
}