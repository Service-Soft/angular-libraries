import { TableColumnFilter } from './table-column-filter.model';
import { TableFilterRange } from './table-filter-range.model';

/**
 * Reads the values of the filters of ui-table, which the table holds as unknown, and says them as text. Internal to
 * the table.
 */
export class TableFilterUtilities {
    /**
     * Resolves what a filter filters by as text, for its badge: the text, the labels of the chosen options, or the
     * bounds of a range, formatted for the locale.
     * @param filter - The filter of the column, none for a text.
     * @param value - The value of the filter.
     * @param locale - The locale of the app.
     * @returns The text, undefined for a value that filters nothing.
     */
    static resolveText(filter: TableColumnFilter | undefined, value: unknown, locale: string): string | undefined {
        switch (filter?.type) {
            case 'select': {
                return filter.options.find(option => option.value === value)?.label;
            }
            case 'multiSelect': {
                const values: unknown[] = this.findValues(value);
                const labels: string[] = filter.options.filter(option => values.includes(option.value)).map(option => option.label);
                return labels.length === 0 ? undefined : labels.join(', ');
            }
            case 'numberRange': {
                const format: Intl.NumberFormat = new Intl.NumberFormat(locale);
                return this.resolveRangeText(this.findNumberRange(value), bound => format.format(bound));
            }
            case 'dateRange': {
                const format: Intl.DateTimeFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
                return this.resolveRangeText(this.findDateRange(value), bound => format.format(bound));
            }
            case 'text':
            case undefined: {
                return typeof value === 'string' ? value : undefined;
            }
        }
    }

    /**
     * Finds the values of the chosen options of a multi select filter.
     * @param value - The value of the filter.
     * @returns The values, none when it is no list.
     */
    static findValues(value: unknown): unknown[] {
        return Array.isArray(value) ? value : [];
    }

    /**
     * Finds the bounds of a number range filter.
     * @param value - The value of the filter.
     * @returns The bounds that are numbers.
     */
    static findNumberRange(value: unknown): TableFilterRange<number> {
        const from: unknown = this.findBound(value, 'from');
        const to: unknown = this.findBound(value, 'to');
        return { from: typeof from === 'number' ? from : undefined, to: typeof to === 'number' ? to : undefined };
    }

    /**
     * Finds the bounds of a date range filter.
     * @param value - The value of the filter.
     * @returns The bounds that are dates.
     */
    static findDateRange(value: unknown): TableFilterRange<Date> {
        const from: unknown = this.findBound(value, 'from');
        const to: unknown = this.findBound(value, 'to');
        return { from: from instanceof Date ? from : undefined, to: to instanceof Date ? to : undefined };
    }

    /**
     * Resolves the value of a range filter from its bounds.
     * @param range - The bounds.
     * @returns The range, undefined without either bound, which filters nothing.
     */
    static resolveRange<V>(range: TableFilterRange<V>): TableFilterRange<V> | undefined {
        if (range.from == undefined && range.to == undefined) {
            return undefined;
        }
        // a bound that is left out is missing, rather than undefined, like in the json of a request.
        return {
            ...range.from == undefined ? {} : { from: range.from },
            ...range.to == undefined ? {} : { to: range.to }
        };
    }

    private static findBound(value: unknown, bound: keyof TableFilterRange<unknown>): unknown {
        return typeof value === 'object' && value != undefined ? Reflect.get(value, bound) : undefined;
    }

    private static resolveRangeText<V>(range: TableFilterRange<V>, format: (bound: V) => string): string | undefined {
        if (range.from != undefined && range.to != undefined) {
            return `${format(range.from)} – ${format(range.to)}`;
        }
        if (range.from != undefined) {
            return `≥ ${format(range.from)}`;
        }
        return range.to == undefined ? undefined : `≤ ${format(range.to)}`;
    }
}