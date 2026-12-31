import { afterNextRender, booleanAttribute, Component, computed, DestroyRef, inject, input, InputSignal, InputSignalWithTransform, LOCALE_ID, signal, Signal, WritableSignal } from '@angular/core';
import { BreakpointUtilities, ResponsiveValue } from '@service-soft/ui/breakpoint';
import { InputWeekday } from '@service-soft/ui/input';

import { OpeningHoursConfig } from './opening-hours-config.model';
import { OPENING_HOURS_CONFIG } from './opening-hours-config.provider';
import { OpeningHoursDayFormat } from './opening-hours-day-format.type';
import { OpeningHoursDay } from './opening-hours-day.model';
import { OpeningHoursMoment } from './opening-hours-moment.model';
import { OpeningHoursRow } from './opening-hours-row.model';
import { OpeningHoursState } from './opening-hours-state.type';
import { OpeningHoursUtilities } from './opening-hours.utilities';

// the status and the day that is today change while the page is open, at the latest on the next minute.
const MINUTE: number = 60_000;

/**
 * The classes of the parts of a day, which differ between the regular and the compact hours.
 */
type OpeningHoursClasses = {
    /**
     * The row of a day.
     */
    row: string,
    /**
     * The cell of the day, today and the others.
     */
    day: Record<'today' | 'other', string>,
    /**
     * The cell of the hours, today and the others.
     */
    hours: Record<'today' | 'other', string>,
    /**
     * A range of times.
     */
    range: string,
    /**
     * What separates a range from the next one.
     */
    separator: string,
    /**
     * The label next to the day that is today.
     */
    today: string
};

// today is bold and has a label that says so. No background: inside a colored surface, a tint of the page's primary
// behind it would lose the contrast of the on- color that the text takes there. Regular days have a line between them
// and each range of times a line of its own. Compact ones are closer together, without lines, and their ranges share a
// line, separated by a dot, and wrap only between them. Their days take only the width of the longest one, which
// leaves the rest of the line to the times. The label of today is a pill, whose transparent border keeps its shape in
// forced colors mode, or, compact, only for screen readers, while the bold day shows it.
// The pill is 19px high, 3px below the top of the line of the day rather than centred on it: its capitals are 9px, so
// only an odd height leaves the same whole pixels above and below them, and centred in the even line of the day, it
// would start on a half pixel, which browsers round differently, moving the text a pixel up or down inside the pill.
// Measured in Chromium and Firefox at 1x to 3x: the text is centred in the pill, and within half a pixel of the middle
// of the capitals of the day. The line height of 15px is the one of the text itself, so the padding is whole pixels.
const MODE_CLASSES: Record<'regular' | 'compact', OpeningHoursClasses> = {
    regular: {
        row: 'border-b border-outline-variant last:border-b-0',
        day: { today: 'py-2 pe-4 text-start align-top font-semibold', other: 'py-2 pe-4 text-start align-top font-normal' },
        hours: { today: 'py-2 align-top font-semibold', other: 'py-2 align-top' },
        range: 'block',
        separator: 'hidden',
        today: `
            mt-[3px] self-start rounded-full border border-transparent bg-primary px-2 py-px text-label-sm leading-[15px] text-on-primary
        `
    },
    compact: {
        row: 'border-0',
        day: {
            today: 'w-0 py-1 pe-4 text-start align-top font-semibold whitespace-nowrap',
            other: 'w-0 py-1 pe-4 text-start align-top font-normal whitespace-nowrap'
        },
        hours: { today: 'py-1 align-top font-semibold', other: 'py-1 align-top' },
        range: 'inline-block',
        separator: 'mx-1.5',
        today: 'sr-only'
    }
};

const TABLE_CLASSES: string = 'w-full border-collapse text-body';

/**
 * The table of the days in a range of widths of the screen.
 */
type OpeningHoursTable = {
    /**
     * The tailwind classes of the table, which hide it outside of its range.
     */
    classes: string,
    /**
     * The tailwind classes of its parts, regular or compact.
     */
    mode: OpeningHoursClasses,
    /**
     * Its rows, in the order of the week.
     */
    rows: OpeningHoursRow[],
    /**
     * The index of the row of today, or -1 before it is known in the browser.
     */
    todayIndex: number,
    /**
     * Whether it marks the hours up with schema.org microdata.
     */
    microdata: boolean
};

// the transparent border keeps the dot in forced colors mode, which removes backgrounds. Before the status is known in
// the browser, there is none.
const STATUS_CLASSES: Record<OpeningHoursState, string> = {
    open: 'size-2.5 shrink-0 rounded-full border border-transparent bg-success',
    closed: 'size-2.5 shrink-0 rounded-full border border-transparent bg-outline',
    unknown: 'hidden'
};

// a class rather than a block of the template, which keeps the template simple enough to follow. Before the status is
// known, the row is empty anyway.
const STATUS_ROW_CLASSES: Record<'shown' | 'hidden', string> = {
    shown: 'mb-2 flex min-h-6 items-center gap-2 text-label-lg',
    hidden: 'hidden'
};

/**
 * The opening hours of a week, like the ones of a practice: each day with its times, split hours like 08:00 to 12:00
 * and 14:00 to 18:00 as well, closed days, and a note per day. The names of the days and the times are written in the
 * language of the app (LOCALE_ID). Days after each other with the same hours can share a row, like 'Monday – Thursday'.
 * In the browser, it marks today and says whether it is open now, in the time zone of the business. A page rendered on
 * the server leaves both out, so a page built ahead of time never shows a day that has passed. The hours are marked up
 * with schema.org microdata. Compact, for a footer, they leave out closed days and put the times of a day on one line.
 * Unset inputs fall back to the values provided with provideOpeningHoursConfig.
 */
@Component({
    selector: 'ui-opening-hours',
    templateUrl: './opening-hours.component.html',
    host: {
        class: 'block'
    }
})
export class OpeningHoursComponent {
    private readonly config: OpeningHoursConfig = inject(OPENING_HOURS_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The opening hours of the days. Days that are left out are closed.
     */
    readonly week: InputSignal<OpeningHoursDay[]> = input.required<OpeningHoursDay[]>();

    /**
     * The day the week starts with, like 1 for Monday or 0 for Sunday.
     */
    readonly firstDayOfWeek: InputSignal<InputWeekday> = input<InputWeekday>(this.config.firstDayOfWeek);

    /**
     * Whether days after each other with the same hours and note share a row, like 'Monday – Thursday'.
     */
    readonly group: InputSignalWithTransform<boolean, unknown> = input(this.config.group, { transform: booleanAttribute });

    /**
     * Whether it says above the days whether it is open now.
     */
    readonly status: InputSignalWithTransform<boolean, unknown> = input(this.config.status, { transform: booleanAttribute });

    /**
     * Whether the hours are marked up with schema.org microdata. They are properties of the item around them, like the
     * business of a ui-address or an element of your own with itemscope.
     */
    readonly microdata: InputSignalWithTransform<boolean, unknown> = input(this.config.microdata, { transform: booleanAttribute });

    /**
     * The time zone of the business, like 'Europe/Berlin', which today and the status are in. Undefined is the one of
     * the browser.
     */
    readonly timeZone: InputSignal<string | undefined> = input<string | undefined>(this.config.timeZone);

    /**
     * Whether the names of the days are written in full, like 'Monday', or short, like 'Mon'. Also by the width of the
     * screen, like `{ default: 'short', md: 'long' }`.
     */
    readonly dayFormat: InputSignal<ResponsiveValue<OpeningHoursDayFormat>> = input<ResponsiveValue<OpeningHoursDayFormat>>(
        this.config.dayFormat
    );

    /**
     * Whether closed days without a note are left out, the times of a day share a line and the days have no lines
     * between them, like in a footer. Also by the width of the screen, like `{ default: true, md: false }` for compact
     * hours on a phone only.
     */
    readonly compact: InputSignalWithTransform<ResponsiveValue<boolean>, ResponsiveValue<boolean> | string | null | undefined> = input(
        this.config.compact,
        { transform: BreakpointUtilities.resolveBooleanAttribute }
    );

    /**
     * The texts.
     */
    protected readonly labels: OpeningHoursConfig = this.config;

    /**
     * The tailwind classes of the row of the status, hidden without one.
     */
    protected readonly statusRowClasses: Record<'shown' | 'hidden', string> = STATUS_ROW_CLASSES;

    /**
     * The schema.org type of a range.
     */
    protected readonly specificationType: string = 'https://schema.org/OpeningHoursSpecification';

    // undefined on the server and while hydrating: a page built ahead of time would show the day it was built on as today.
    private readonly now: WritableSignal<Date | undefined> = signal(undefined);

    private readonly moment: Signal<OpeningHoursMoment | undefined> = computed(() => {
        const now: Date | undefined = this.now();
        return now == undefined ? undefined : OpeningHoursUtilities.resolveMoment(now, this.timeZone());
    });

    /**
     * The table of the days for each range of widths of the screen in which compact and the format of the days stay
     * the same, only one of them shown. One for every width, unless they differ by breakpoint.
     */
    protected readonly tables: Signal<OpeningHoursTable[]> = computed(() => {
        const moment: OpeningHoursMoment | undefined = this.moment();
        return BreakpointUtilities.resolveSegments(this.compact(), this.dayFormat()).map((segment, index) => {
            const compact: boolean = BreakpointUtilities.resolveValue(this.compact(), segment.from);
            const rows: OpeningHoursRow[] = this.resolveRows(compact, BreakpointUtilities.resolveValue(this.dayFormat(), segment.from));
            return {
                classes: `${TABLE_CLASSES} ${segment.classes}`,
                mode: MODE_CLASSES[compact ? 'compact' : 'regular'],
                rows,
                todayIndex: moment == undefined ? -1 : rows.findIndex(row => row.weekdays.includes(moment.weekday)),
                // every table has the same hours, compact only leaves out closed days, which have none. Only the first
                // marks them up, so search engines don't find each of them more than once
                microdata: this.microdata() && index === 0
            };
        });
    });

    /**
     * Whether it is open now, unknown before it is known in the browser.
     */
    protected readonly state: Signal<OpeningHoursState> = computed(() => {
        const moment: OpeningHoursMoment | undefined = this.moment();
        if (moment == undefined) {
            return 'unknown';
        }
        return OpeningHoursUtilities.isOpen(this.week(), moment) ? 'open' : 'closed';
    });

    /**
     * The tailwind classes of the dot before the status.
     */
    protected readonly statusClasses: Signal<string> = computed(() => STATUS_CLASSES[this.state()]);

    /**
     * The text of the status, empty before it is known.
     */
    protected readonly statusText: Signal<string> = computed(() => {
        const texts: Record<OpeningHoursState, string> = {
            open: this.config.openNowLabel,
            closed: this.config.closedNowLabel,
            unknown: ''
        };
        return texts[this.state()];
    });

    constructor() {
        const destroyRef: DestroyRef = inject(DestroyRef);
        // only in the browser, once the page is hydrated: what the server rendered matches the first render there.
        afterNextRender(() => {
            this.now.set(new Date());
            const interval: ReturnType<typeof setInterval> = setInterval(() => this.now.set(new Date()), MINUTE);
            destroyRef.onDestroy(() => clearInterval(interval));
        });
    }

    // the rows of the days, in the order of the week. Compact, without the closed days that have no note.
    private resolveRows(compact: boolean, dayFormat: OpeningHoursDayFormat): OpeningHoursRow[] {
        const rows: OpeningHoursRow[] = OpeningHoursUtilities.resolveRows(
            this.week(),
            this.firstDayOfWeek(),
            this.group(),
            this.locale,
            dayFormat
        );
        return compact ? rows.filter(row => row.ranges.length > 0 || (row.note ?? '') !== '') : rows;
    }
}