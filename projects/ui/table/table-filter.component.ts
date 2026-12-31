import { Component, computed, inject, input, InputSignal, output, OutputEmitterRef, Signal } from '@angular/core';
import { InputOption } from '@service-soft/ui/input';
import { InputDateRangeComponent } from '@service-soft/ui/input-date-range';
import { InputMultiSelectComponent } from '@service-soft/ui/input-multi-select';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';

import { TableColumnFilter } from './table-column-filter.model';
import { TableColumn } from './table-column.model';
import { TableConfig } from './table-config.model';
import { TABLE_CONFIG } from './table-config.provider';
import { TableFilterRange } from './table-filter-range.model';
import { TableFilterUtilities } from './table-filter.utilities';

/**
 * The filter of a column of ui-table, in the popover of its header: a text, one or several of a few options, or a
 * range of numbers or dates. Internal to the table.
 */
@Component({
    selector: 'ui-table-filter',
    templateUrl: './table-filter.component.html',
    imports: [InputStringComponent, InputSelectComponent, InputMultiSelectComponent, InputNumberComponent, InputDateRangeComponent],
    // text-start: the header of a column aligned to the end would align the text of the controls there too.
    host: { class: 'block text-start' }
})
export class TableFilterComponent<T> {
    private readonly config: TableConfig = inject(TABLE_CONFIG);

    /**
     * The column.
     */
    readonly column: InputSignal<TableColumn<T>> = input.required<TableColumn<T>>();

    /**
     * The value of the filter: the text, the value of the chosen option, the values of the chosen options, or the
     * bounds of a range.
     */
    readonly value: InputSignal<unknown> = input.required<unknown>();

    /**
     * Emits the value the user filters by, undefined for nothing.
     */
    readonly changed: OutputEmitterRef<unknown> = output<unknown>();

    /**
     * Emits when the user is done, by Enter in a text or a number, or by choosing the one option of a select.
     */
    readonly done: OutputEmitterRef<void> = output();

    /**
     * The filter of the column.
     */
    protected readonly filter: Signal<TableColumnFilter | undefined> = computed(() => this.column().filter);

    /**
     * The name of the input, with the label of its column.
     */
    protected readonly filterLabel: Signal<string> = computed(() => this.config.filterLabel(this.column().label));

    /**
     * The choice of a select that filters nothing.
     */
    protected readonly allLabel: string = this.config.allLabel;

    /**
     * The labels of the fields of a number range.
     */
    protected readonly labels: TableConfig = this.config;

    /**
     * The text of a text filter.
     */
    protected readonly text: Signal<string> = computed(() => {
        const value: unknown = this.value();
        return typeof value === 'string' ? value : '';
    });

    /**
     * The options of a select or multi select filter, none for the others.
     */
    protected readonly options: Signal<InputOption<unknown>[]> = computed(() => {
        const filter: TableColumnFilter | undefined = this.filter();
        return filter?.type === 'select' || filter?.type === 'multiSelect' ? filter.options : [];
    });

    /**
     * The values of the chosen options of a multi select filter.
     */
    protected readonly values: Signal<unknown[]> = computed(() => TableFilterUtilities.findValues(this.value()));

    /**
     * The bounds of a number range filter.
     */
    protected readonly numberRange: Signal<TableFilterRange<number>> = computed(() => TableFilterUtilities.findNumberRange(this.value()));

    /**
     * The days of a date range filter.
     */
    protected readonly dateRange: Signal<TableFilterRange<Date>> = computed(() => TableFilterUtilities.findDateRange(this.value()));

    /**
     * Takes the text the user typed, nothing for an empty one.
     * @param text - The text.
     */
    protected changeText(text: string): void {
        this.changed.emit(text === '' ? undefined : text);
    }

    /**
     * Is done with the text or number, on Enter.
     * @param event - The keydown of Enter.
     */
    // closing the popover moves the focus back to its trigger, which the default action of the same Enter would then
    // press and open the popover again.
    protected finishText(event: Event): void {
        event.preventDefault();
        this.done.emit();
    }

    /**
     * Takes the option the user chose, undefined for the empty choice, and is done.
     * @param value - The value of the option.
     */
    protected choose(value: unknown): void {
        this.changed.emit(value);
        this.done.emit();
    }

    /**
     * Takes the options the user chose, nothing for none. The list stays open, for the next one.
     * @param values - The values of the options.
     */
    protected chooseSeveral(values: unknown[]): void {
        this.changed.emit(values.length === 0 ? undefined : values);
    }

    /**
     * Takes a bound of a number range the user typed.
     * @param bound - Which bound.
     * @param value - The number, undefined for an empty field.
     */
    protected changeNumberRange(bound: keyof TableFilterRange<number>, value: number | undefined): void {
        this.changed.emit(TableFilterUtilities.resolveRange({ ...this.numberRange(), [bound]: value }));
    }

    /**
     * Takes the days the user chose, from the start of the first to the end of the last, so a row of any time on the
     * last day is in it.
     * @param start - The first day.
     * @param end - The last day.
     */
    // the bounds, not the range of the date range input: its type would load the input with the table, which only a
    // filter of dates loads.
    protected changeDateRange(start: Date | undefined, end: Date | undefined): void {
        this.changed.emit(TableFilterUtilities.resolveRange({
            from: start,
            to: end == undefined ? undefined : new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999)
        }));
    }
}