import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, input, InputSignal, LOCALE_ID, model, ModelSignal, signal, Signal, untracked, viewChild, viewChildren, WritableSignal } from '@angular/core';
import { faCalendarDays } from '@fortawesome/free-solid-svg-icons/faCalendarDays';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { BaseInputDirective, INPUT_BOX_BACKGROUND_CLASSES, INPUT_BOX_CLASSES, INPUT_BOX_SIZE_CLASSES, InputCalendarColor, InputFieldComponent, InputValidation, InputValidityError } from '@service-soft/ui/input';
import { INPUT_DATE_CALENDAR_BORDER_CLASSES, INPUT_DATE_CALENDAR_BUTTON_CLASSES, INPUT_DATE_CALENDAR_CLASSES, InputDateCalendarComponent, InputDateType, InputDateUtilities } from '@service-soft/ui/input-date';
import { INPUT_TIME_CONFIG, InputTimePickerComponent, InputTimeUtilities } from '@service-soft/ui/input-time';

import { InputDateRangeDuration } from './input-date-range-duration.model';
import { InputDateRangeSideField } from './input-date-range-side-field.model';
import { InputDateRangeSide } from './input-date-range-side.type';
import { InputDateRangeTimePicker } from './input-date-range-time-picker.model';
import { InputDateRangeTimes } from './input-date-range-times.type';
import { InputDateRange } from './input-date-range.model';
import { InputDateRangeUtilities } from './input-date-range.utilities';

// relative for the button that opens the calendar, which sits at its end like in a date input, with room for it.
const BOX_CLASSES: string = 'relative pe-11';

// the sides stand next to each other, with a line between them, while the box is wide enough for both texts, and below
// each other, the line across, where it isn't, so no text is cut off, like on a phone or in a narrow column of a row.
// The width they need depends on the length of their texts, like a day alone or a day and a time in English.
const STACKED_BOX_CLASSES: Record<'short' | 'medium' | 'long', string> = {
    short: '@max-xs:flex-col @max-xs:items-stretch',
    medium: '@max-sm:flex-col @max-sm:items-stretch',
    long: '@max-[27rem]:flex-col @max-[27rem]:items-stretch'
};

// the line between the sides, by the same widths.
const SEPARATOR_CLASSES: Record<'short' | 'medium' | 'long', string> = {
    short: 'w-px self-stretch bg-outline-variant @max-xs:h-px @max-xs:w-auto',
    medium: 'w-px self-stretch bg-outline-variant @max-sm:h-px @max-sm:w-auto',
    long: 'w-px self-stretch bg-outline-variant @max-[27rem]:h-px @max-[27rem]:w-auto'
};

// a moment late in a day of a two-digit month, whose text is as long as a text of the format gets.
const LONGEST_MOMENT: Date = new Date(2026, 11, 31, 18, 30);

// each side takes half of the line. Its outline is hidden, the box shows the focus; hidden rather than none, so forced
// colors mode still draws it.
const TEXT_CLASSES: string = `
    min-w-0 flex-1 bg-transparent px-1.5 text-body text-on-surface outline-hidden
    placeholder:text-on-surface-variant
`;

const SIDES: readonly InputDateRangeSide[] = ['start', 'end'];

// the type of a native input of a day and a time, whose values compare like their moments.
const DATE_TIME: InputDateType = 'datetime-local';

/**
 * An input for a period from a start to an end, like a booking from its pick-up to its return, with its label, hint
 * and validation error. It is one box with a text for the start and one for the end, where the user types the day in the
 * format of the language of the app (LOCALE_ID) like in ui-input-date: focus moves on to the end once the start is
 * typed in full, and back with Backspace or the left arrow at the beginning of the end. Its button opens one calendar,
 * which shows the range and chooses its start, then its end. With times, each side is a day and a time, and the calendar
 * offers the times of the day of a side next to the month once its day is chosen, like the opening hours.
 * Bind its value two-way with [(value)], an InputDateRange in the time zone of the browser. The rules of the range, like
 * min and max, minDuration and maxDuration, dayValidation and times, make the native input of the start invalid, so a
 * form only submits when the range is valid. The calendar doesn't offer the days they rule out. The error shows once the
 * user left the input or tried to submit its form, or when showValidationError is set to true.
 * Unset inputs fall back to the values provided with provideInputConfig.
 */
@Component({
    selector: 'ui-input-date-range',
    templateUrl: './input-date-range.component.html',
    imports: [IconComponent, InputDateCalendarComponent, InputFieldComponent, InputTimePickerComponent],
    host: {
        class: 'flex flex-col'
    }
})
export class InputDateRangeComponent extends BaseInputDirective<InputDateRange> {
    /**
     * The range of the input. A side is undefined while the input holds no complete date for it.
     */
    readonly value: ModelSignal<InputDateRange> = model<InputDateRange>({ start: undefined, end: undefined });

    /**
     * The earliest allowed start. Any time of its day is allowed.
     */
    readonly min: InputSignal<Date | undefined> = input<Date>();

    /**
     * The latest allowed end. Any time of its day is allowed.
     */
    readonly max: InputSignal<Date | undefined> = input<Date>();

    /**
     * The shortest allowed range, in days or hours.
     */
    readonly minDuration: InputSignal<InputDateRangeDuration | undefined> = input<InputDateRangeDuration>();

    /**
     * The longest allowed range, in days or hours.
     */
    readonly maxDuration: InputSignal<InputDateRangeDuration | undefined> = input<InputDateRangeDuration>();

    /**
     * Checks a day the range starts or ends on, at midnight, like a closed weekday or a day that is booked out. It
     * returns the error message, or undefined for a day that is allowed. The calendar doesn't offer the days it rejects.
     */
    readonly dayValidation: InputSignal<InputValidation<Date> | undefined> = input<InputValidation<Date>>();

    /**
     * The times the range can start and end at, as 'HH:mm'. Each side is then a day and a time, and the calendar offers
     * the times of the day of a side. Without them, the range is of days, and both sides are midnight.
     */
    readonly times: InputSignal<InputDateRangeTimes | undefined> = input<InputDateRangeTimes>();

    /**
     * The label of the start, like 'Pick-up', which screen readers read for its text. The default comes from
     * provideInputConfig.
     */
    readonly startLabel: InputSignal<string> = input<string>(this.config.rangeStartLabel);

    /**
     * The label of the end, like 'Return', which screen readers read for its text. The default comes from
     * provideInputConfig.
     */
    readonly endLabel: InputSignal<string> = input<string>(this.config.rangeEndLabel);

    /**
     * The color of the header of the calendar, with the month and its buttons.
     */
    readonly color: InputSignal<InputCalendarColor> = input<InputCalendarColor>(this.config.calendarColor);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly injector: Injector = inject(Injector);

    /**
     * The format of a side without times, a day.
     */
    private readonly dateFormat: Intl.DateTimeFormat = InputDateUtilities.resolveFormat(this.locale, 'date');

    /**
     * The format of a side with times, a day and a time.
     */
    private readonly dateTimeFormat: Intl.DateTimeFormat = InputDateUtilities.resolveFormat(this.locale, DATE_TIME);

    /**
     * The format the texts show their side in, with the time when the range has times.
     */
    private readonly format: Signal<Intl.DateTimeFormat> = computed(() => {
        return this.times() == undefined ? this.dateFormat : this.dateTimeFormat;
    });

    // how long the text of a side gets, its placeholder or a moment in its format, which decides the width of the box
    // below which the sides stack.
    private readonly textLength: Signal<'short' | 'medium' | 'long'> = computed(() => {
        const length: number = Math.max(this.shownPlaceholder().length, this.format().format(LONGEST_MOMENT).length);
        if (length <= 10) {
            return 'short';
        }
        return length <= 17 ? 'medium' : 'long';
    });

    /**
     * The texts of the start and the end, which are only a date once they are complete.
     */
    protected readonly texts: WritableSignal<Record<InputDateRangeSide, string>> = signal({ start: '', end: '' });

    /**
     * The name of the times of the calendar, read with the label of their side.
     */
    private readonly timePickerLabel: string = inject(INPUT_TIME_CONFIG).timePickerLabel;

    /**
     * Which side the calendar chooses next.
     */
    protected readonly choosing: WritableSignal<InputDateRangeSide> = signal('start');

    /**
     * Whether the calendar chooses the time of that side, after its day.
     */
    protected readonly choosingTime: WritableSignal<boolean> = signal(false);

    /**
     * The placeholder of both sides, by default the parts of their format, like 'MM/DD/YYYY'.
     */
    protected readonly shownPlaceholder: Signal<string> = computed(() => {
        return this.placeholder() ?? InputDateUtilities.resolvePlaceholder(this.format(), this.config.datePlaceholderParts);
    });

    // the browser only knows that the text of the start is required, it can't read a date. Everything else is checked by
    // resolveCustomError, which the native input of the start carries for the whole range.
    /**
     * The errors of the native ValidityState a date range can have.
     */
    protected readonly validityErrors: readonly InputValidityError[] = ['valueMissing'];

    /**
     * The name of the calendar.
     */
    protected readonly datePickerLabel: string = this.config.dateRangePickerLabel;

    /**
     * The icon of the button that opens the calendar.
     */
    protected readonly datePickerIcon: IconDefinition = faCalendarDays;

    /**
     * The tailwind classes of the button that opens the calendar.
     */
    protected readonly calendarButtonClasses: string = INPUT_DATE_CALENDAR_BUTTON_CLASSES;

    /**
     * The tailwind classes of the box that holds both sides, which looks like an input.
     */
    protected readonly boxClasses: Signal<string> = computed(() => {
        const background: string = INPUT_BOX_BACKGROUND_CLASSES[this.readonly() ? 'readonly' : 'editable'];
        const stacked: string = STACKED_BOX_CLASSES[this.textLength()];
        return `${INPUT_BOX_CLASSES} ${background} ${INPUT_BOX_SIZE_CLASSES[this.size()]} ${BOX_CLASSES} ${stacked}`;
    });

    /**
     * The tailwind classes of the line between the start and the end.
     */
    protected readonly separatorClasses: Signal<string> = computed(() => SEPARATOR_CLASSES[this.textLength()]);

    /**
     * The tailwind classes of the native input of a side, which only holds its text.
     */
    protected readonly textClasses: string = TEXT_CLASSES;

    /**
     * The tailwind classes of the popover of the calendar.
     */
    protected readonly calendarClasses: Signal<string> = computed(() => {
        return `${INPUT_DATE_CALENDAR_CLASSES} ${INPUT_DATE_CALENDAR_BORDER_CLASSES[this.color()]}`;
    });

    /**
     * The id of the popover of the calendar, which its button points to.
     */
    protected readonly calendarId: Signal<string> = computed(() => `${this.inputId()}-calendar`);

    /**
     * Whether the calendar is open, which the browser decides.
     */
    protected readonly calendarOpen: WritableSignal<boolean> = signal(false);

    /**
     * What the calendar chooses next, which screen readers announce: the label of a side, or the name of its times.
     */
    protected readonly choosingLabel: Signal<string> = computed(() => {
        const label: string = this.resolveSideLabel(this.choosing());
        return this.choosingTime() ? `${this.timePickerLabel}, ${label}` : label;
    });

    /**
     * The start and the end, as their texts show them.
     */
    protected readonly sideFields: Signal<InputDateRangeSideField[]> = computed(() => SIDES.map(side => this.toSideField(side)));

    /**
     * The times of the side the calendar chooses the time of, while it does.
     */
    protected readonly timePicker: Signal<InputDateRangeTimePicker | undefined> = computed(() => {
        const times: InputDateRangeTimes | undefined = this.times();
        const side: InputDateRangeSide = this.choosing();
        const date: Date | undefined = this.value()[side];
        if (times == undefined || !this.choosingTime() || date == undefined) {
            return undefined;
        }
        return {
            side,
            label: `${this.timePickerLabel}, ${this.resolveSideLabel(side)}`,
            times: InputDateRangeUtilities.resolveTimesOfDay(times, date),
            time: InputTimeUtilities.getTime(date)
        };
    });

    /**
     * Checks a day of the calendar, so it doesn't offer the days that can't be chosen: the ones dayValidation rejects,
     * the ones without times and, while it chooses the end, the ones after the start that make the range too short or
     * too long in days.
     */
    // the days before the start are offered while choosing the end: choosing one starts the range again. So is the start
    // itself, which stays chosen and must not look like a day that can't be: choosing it as the end only counts when
    // the range of one day is long enough, see choose.
    protected readonly calendarValidation: Signal<InputValidation<Date>> = computed(() => {
        const dayValidation: InputValidation<Date> | undefined = this.dayValidation();
        const times: InputDateRangeTimes | undefined = this.times();
        const start: Date | undefined = this.choosing() === 'end' ? this.value().start : undefined;
        const minDuration: InputDateRangeDuration | undefined = this.minDuration();
        const maxDuration: InputDateRangeDuration | undefined = this.maxDuration();
        return day => {
            const dayError: string | undefined = dayValidation?.(day);
            if (dayError != undefined) {
                return dayError;
            }
            if (times != undefined && InputDateRangeUtilities.resolveTimesOfDay(times, day).length === 0) {
                return this.config.errorMessages.timeNotAllowed;
            }
            return start == undefined || day <= InputDateUtilities.resolveDayStart(start)
                ? undefined
                : this.resolveDurationError(start, day, minDuration, maxDuration, 'days');
        };
    });

    private readonly calendar: Signal<ElementRef<HTMLElement>> = viewChild.required<ElementRef<HTMLElement>>('calendar');

    private readonly calendarComponent: Signal<InputDateCalendarComponent | undefined> = viewChild(InputDateCalendarComponent);

    private readonly box: Signal<ElementRef<HTMLElement>> = viewChild.required<ElementRef<HTMLElement>>('box');

    private readonly sideInputs: Signal<readonly ElementRef<HTMLInputElement>[]> = viewChildren<ElementRef<HTMLInputElement>>('sideInput');

    constructor() {
        super();
        // like ui-input-date: a text is only replaced when the value is another moment than the text holds, so writing
        // back an incomplete date as undefined doesn't delete what the user typed.
        effect(() => {
            const value: InputDateRange = this.value();
            const format: Intl.DateTimeFormat = this.format();
            untracked(() => {
                const texts: Record<InputDateRangeSide, string> = this.texts();
                const start: string = this.resolveText(value.start, texts.start, format);
                const end: string = this.resolveText(value.end, texts.end, format);
                if (start !== texts.start || end !== texts.end) {
                    this.texts.set({ start, end });
                }
            });
        });
    }

    /**
     * Takes what the user typed for a side as its text, and the moment in it as the side of the value. A day without a
     * time takes the time the side had, or the first time of the day. Once the start is typed in full, focus moves on to
     * the end.
     * @param side - The side.
     * @param text - The text of its input.
     * @param event - The input event, which says whether the user typed or deleted.
     */
    protected updateText(side: InputDateRangeSide, text: string, event: Event): void {
        this.texts.update(texts => ({ ...texts, [side]: text }));
        const date: Date | undefined = this.findMomentInText(side, text);
        this.value.update(value => ({ ...value, [side]: date }));
        const typed: boolean = event instanceof InputEvent && event.inputType.startsWith('insert');
        if (side === 'start' && typed && date != undefined && text.trim().length >= this.format().format(date).length) {
            this.focusSide('end', 'start');
        }
    }

    /**
     * Moves focus between the sides like between the fields of a code: from the beginning of the end back to the end of
     * the start with Backspace or the left arrow, and from the end of the start on to the end with the right arrow.
     * @param side - The side the key was pressed in.
     * @param event - The key that was pressed.
     */
    protected moveBetweenSides(side: InputDateRangeSide, event: KeyboardEvent): void {
        if (!(event.target instanceof HTMLInputElement) || event.target.selectionStart !== event.target.selectionEnd || event.altKey
            || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }
        const caret: number | null = event.target.selectionStart;
        const atStart: boolean = caret === 0;
        const atEnd: boolean = caret === event.target.value.length;
        if (side === 'end' && atStart && (event.key === 'Backspace' || event.key === 'ArrowLeft')) {
            event.preventDefault();
            this.focusSide('start', 'end');
        }
        else if (side === 'start' && atEnd && event.key === 'ArrowRight') {
            event.preventDefault();
            this.focusSide('end', 'start');
        }
    }

    /**
     * Writes the moment the user typed for a side in the format of the input, like '01/02/2026' for '1/2/2026'.
     * @param side - The side.
     */
    protected finishTyping(side: InputDateRangeSide): void {
        const date: Date | undefined = this.value()[side];
        if (date != undefined) {
            this.texts.update(texts => ({ ...texts, [side]: this.format().format(date) }));
        }
    }

    /**
     * Shows the validation error from now on, once focus left the whole range rather than only one of its sides, which
     * would show that the range is incomplete before the user had the chance to fill in its other side.
     * @param event - The focusout event.
     */
    protected leave(event: FocusEvent): void {
        if (!(event.relatedTarget instanceof Node && this.box().nativeElement.contains(event.relatedTarget))) {
            this.showValidationError.set(true);
        }
    }

    /**
     * Lets the calendar choose the start first, or the end when the range has a start but no end.
     */
    protected startChoosing(): void {
        const { start, end } = this.value();
        this.choosing.set(start != undefined && end == undefined ? 'end' : 'start');
        this.choosingTime.set(false);
    }

    /**
     * Notes whether the calendar is open, which the browser decides, and starts choosing again once it closed.
     * @param open - Whether it is open.
     */
    protected toggleCalendar(open: boolean): void {
        this.calendarOpen.set(open);
        if (!open) {
            this.choosingTime.set(false);
        }
    }

    /**
     * Takes the day the user chose in the calendar for the side it chooses: the start, after which it chooses the end,
     * or the end, which closes it. With times, the time of the side comes after its day. A day before the start starts
     * the range again, like the start itself when a range of one day is too short, and a start after the end removes
     * the end. The browser moves focus back to the button that opened it.
     * @param day - The day, at midnight.
     */
    protected choose(day: Date): void {
        const { start, end } = this.value();
        if (this.choosing() === 'end' && start != undefined && day >= InputDateUtilities.resolveDayStart(start)
            && this.resolveDurationError(start, day, this.minDuration(), this.maxDuration(), 'days') == undefined) {
            this.value.set({ start, end: this.resolveSideMoment('end', day) });
            this.continueAfterDay('end');
            return;
        }
        const keepsEnd: boolean = end != undefined && InputDateUtilities.resolveDayStart(end) >= day;
        this.value.set({ start: this.resolveSideMoment('start', day), end: keepsEnd ? end : undefined });
        this.choosing.set('start');
        this.continueAfterDay('start');
    }

    /**
     * Takes the time the user chose for the side the calendar chooses, on its day. After the start, the calendar chooses
     * the end, unless the range has one, and after the end it closes.
     * @param time - The time, as 'HH:mm'.
     */
    protected chooseTime(time: string): void {
        const side: InputDateRangeSide = this.choosing();
        const date: Date | undefined = this.value()[side];
        if (date != undefined) {
            this.value.update(value => ({ ...value, [side]: InputDateRangeUtilities.resolveMoment(date, time) }));
        }
        this.choosingTime.set(false);
        if (side === 'end' || this.value().end != undefined) {
            this.finishChoosing();
            return;
        }
        this.choosing.set('end');
        // the times are gone, which had focus
        afterNextRender(() => this.calendarComponent()?.focus(), { injector: this.injector });
    }

    /**
     * Resolves whether the texts are dates and the range is complete and in order, then its rules, then the custom
     * validation.
     * @returns The message, or undefined when the range is empty or meets every rule.
     */
    protected override resolveCustomError(): string | undefined {
        const { start, end } = this.value();
        const texts: Record<InputDateRangeSide, string> = this.texts();
        if ((texts.start.trim() !== '' && start == undefined) || (texts.end.trim() !== '' && end == undefined)) {
            return this.config.errorMessages.badInput;
        }
        if (start == undefined && end == undefined) {
            return super.resolveCustomError();
        }
        if (start == undefined || end == undefined) {
            return this.config.errorMessages.rangeIncomplete;
        }
        return end < start
            ? this.config.errorMessages.rangeReversed
            : this.resolveBoundsError(start, end)
                ?? this.dayValidation()?.(InputDateUtilities.resolveDayStart(start))
                ?? this.dayValidation()?.(InputDateUtilities.resolveDayStart(end))
                ?? this.resolveTimeError(start, end)
                ?? this.resolveDurationError(start, end, this.minDuration(), this.maxDuration(), 'all')
                ?? super.resolveCustomError();
    }

    // after the day of a side: its time, when the range has times, else the end after the start, unless the range has
    // one that is still after it, or the end of choosing.
    private continueAfterDay(side: InputDateRangeSide): void {
        if (this.times() != undefined) {
            this.choosingTime.set(true);
            return;
        }
        if (side === 'start' && this.value().end == undefined) {
            this.choosing.set('end');
            return;
        }
        this.finishChoosing();
    }

    private finishChoosing(): void {
        this.choosing.set('start');
        this.choosingTime.set(false);
        this.showValidationError.set(true);
        this.calendar().nativeElement.hidePopover();
    }

    // the caret at the end of the start, coming back from the end, or at the beginning of the end, going on from the start.
    private focusSide(side: InputDateRangeSide, from: InputDateRangeSide): void {
        const element: HTMLInputElement | undefined = this.sideInputs()[SIDES.indexOf(side)]?.nativeElement;
        if (element == undefined) {
            return;
        }
        element.focus();
        const caret: number = from === 'end' ? element.value.length : 0;
        element.setSelectionRange(caret, caret);
    }

    private toSideField(side: InputDateRangeSide): InputDateRangeSideField {
        const id: string = this.inputId();
        const labelId: string = `${id}-${side}-label`;
        const name: string | undefined = this.name();
        return {
            side,
            label: this.resolveSideLabel(side),
            labelId,
            // the start is what the label of the range points to
            inputId: side === 'start' ? id : `${id}-end`,
            labelledBy: `${this.labelId()} ${labelId}`,
            name: name == undefined ? undefined : `${name}-${side}`,
            text: this.texts()[side]
        };
    }

    private resolveSideLabel(side: InputDateRangeSide): string {
        return side === 'start' ? this.startLabel() : this.endLabel();
    }

    // with times, a day and a time, or a day alone, which takes a time like a day chosen in the calendar.
    private findMomentInText(side: InputDateRangeSide, text: string): Date | undefined {
        if (this.times() == undefined) {
            const day: Date | undefined = InputDateUtilities.findDateInText(text, this.dateFormat);
            return day == undefined ? undefined : InputDateUtilities.resolveDayStart(day);
        }
        const moment: Date | undefined = InputDateUtilities.findDateInText(text, this.dateTimeFormat);
        if (moment != undefined) {
            return moment;
        }
        const day: Date | undefined = InputDateUtilities.findDateInText(text, this.dateFormat);
        return day == undefined ? undefined : this.resolveSideMoment(side, day);
    }

    // a day typed without its time, while the user is still typing it, is kept as long as the side is on that day.
    private resolveText(date: Date | undefined, text: string, format: Intl.DateTimeFormat): string {
        const moment: Date | undefined = InputDateUtilities.findDateInText(text, format);
        const day: Date | undefined = InputDateUtilities.findDateInText(text, this.dateFormat);
        const kept: boolean = moment == undefined && format !== this.dateFormat
            ? InputDateUtilities.getNativeValue(date, 'date') === InputDateUtilities.getNativeValue(day, 'date')
            : InputDateUtilities.getNativeValue(date, DATE_TIME) === InputDateUtilities.getNativeValue(moment, DATE_TIME);
        if (kept) {
            return text;
        }
        return date == undefined ? '' : format.format(date);
    }

    // a new day keeps the time the side had, also one the new day doesn't offer, which then shows its error rather than
    // changing the time behind the user's back. Only a side without a time yet takes the first one of its day.
    private resolveSideMoment(side: InputDateRangeSide, day: Date): Date {
        const times: InputDateRangeTimes | undefined = this.times();
        if (times == undefined) {
            return InputDateUtilities.resolveDayStart(day);
        }
        const previous: Date | undefined = this.value()[side];
        const time: string | undefined = previous == undefined
            ? InputDateRangeUtilities.resolveTimesOfDay(times, day).at(0)
            : InputTimeUtilities.getTime(previous);
        return InputDateRangeUtilities.resolveMoment(day, time);
    }

    // by the values of a native date input, which sort like their days.
    private resolveBoundsError(start: Date, end: Date): string | undefined {
        const min: string = InputDateUtilities.getNativeValue(this.min(), 'date');
        const max: string = InputDateUtilities.getNativeValue(this.max(), 'date');
        if (min !== '' && InputDateUtilities.getNativeValue(start, 'date') < min) {
            return this.config.errorMessages.rangeUnderflow;
        }
        return max !== '' && InputDateUtilities.getNativeValue(end, 'date') > max ? this.config.errorMessages.rangeOverflow : undefined;
    }

    private resolveTimeError(start: Date, end: Date): string | undefined {
        const times: InputDateRangeTimes | undefined = this.times();
        if (times == undefined) {
            return undefined;
        }
        const allowed: boolean = [start, end].every(date => {
            return InputDateRangeUtilities.resolveTimesOfDay(times, date).includes(InputTimeUtilities.getTime(date));
        });
        return allowed ? undefined : this.config.errorMessages.timeNotAllowed;
    }

    // the calendar only knows days, so it only checks durations in days. The value checks all of them.
    private resolveDurationError(
        start: Date,
        end: Date,
        minDuration: InputDateRangeDuration | undefined,
        maxDuration: InputDateRangeDuration | undefined,
        units: 'days' | 'all'
    ): string | undefined {
        if (this.isChecked(minDuration, units) && InputDateRangeUtilities.resolveDurationDifference(start, end, minDuration) < 0) {
            return this.config.errorMessages.rangeTooShort;
        }
        const tooLong: boolean = this.isChecked(maxDuration, units)
            && InputDateRangeUtilities.resolveDurationDifference(start, end, maxDuration) > 0;
        return tooLong ? this.config.errorMessages.rangeTooLong : undefined;
    }

    private isChecked(duration: InputDateRangeDuration | undefined, units: 'days' | 'all'): duration is InputDateRangeDuration {
        return duration != undefined && (units === 'all' || 'days' in duration);
    }
}