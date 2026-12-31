import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, InputSignal, LOCALE_ID, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { CHART_CONFIG, ChartConfig, ChartPalette, ChartPaletteUtilities } from '@service-soft/ui/chart';
import { DetailsComponent, SummaryComponent } from '@service-soft/ui/details';

import { BarChartConfig } from './bar-chart-config.model';
import { BAR_CHART_CONFIG } from './bar-chart-config.provider';
import { BarChartGroup } from './bar-chart-group.model';
import { BarChartLayoutUtilities } from './bar-chart-layout.utilities';
import { BarChartSeries } from './bar-chart-series.model';
import { ChartTick } from './chart-tick.model';
import { ChartTicks } from './chart-ticks.model';

// set by the angular cli and false in production builds, which then leave out everything it guards.
declare const ngDevMode: unknown;

// the space around the plot in px: the labels of the ticks stand left of it, those of the categories below it. The left
// one grows with the longest label of a tick, at about this many px a character of text-label-sm.
const PADDING_TOP: number = 8;
const PADDING_RIGHT: number = 4;
const PADDING_BOTTOM: number = 24;
const CHARACTER_WIDTH: number = 7;
const TICK_LABEL_GAP: number = 8;

// a bar is at most 24px wide and leaves the rest of its category as air, with 2px of the surface between the bars of a
// category. Its end is rounded by 4px, the end on the baseline square.
const BAR_MAX_WIDTH: number = 24;
const BAR_GAP: number = 2;
const BAR_RADIUS: number = 4;
const GROUP_SHARE: number = 0.7;

// about how many steps the value axis has.
const TICK_COUNT: number = 4;

// the width the chart is drawn for before it is measured, like on the server, where the svg scales to its box.
const DEFAULT_WIDTH: number = 640;

// the grid is a hairline one step off the surface, the baseline at 0 a step stronger.
const GRID_LINE_CLASSES: string = 'stroke-outline-variant';
const ZERO_LINE_CLASSES: string = 'stroke-outline';

// the tooltip, drawn like the one of uiTooltip: on the surface, with a border, on elevation 2. It follows the category
// the pointer or the focus is on, and takes no pointer, so it never covers the area it belongs to.
const TOOLTIP_CLASSES: string = `
    pointer-events-none absolute top-0 z-10 flex min-w-32 -translate-x-1/2 flex-col gap-1 rounded-menu border
    border-outline-variant bg-surface px-2 py-1 text-start text-body-sm text-on-surface shadow-2
`;

/**
 * A bar chart of one or more series by category, like the revenue and the expenses of each month: `<ui-bar-chart
 * label="Revenue and expenses 2026" categoryLabel="Month" [categories]="months" [series]="series" [format]="{ style:
 * 'currency', currency: 'EUR' }" />`. The bars of a category stand side by side on a baseline at 0, negative values
 * below it, and the series take the colors of the palette one after the other, unless one names its own. Two or more
 * series have a legend. The pointer or the keyboard focus on a category shows a tooltip with every value, and the
 * details below the chart show them all as a table, which screen readers read as well. The values are written with
 * Intl in the language of the app (LOCALE_ID). The chart is as wide as its box. Unset inputs fall back to the values
 * provided with provideBarChartConfig.
 */
@Component({
    selector: 'ui-bar-chart',
    templateUrl: './bar-chart.component.html',
    imports: [DetailsComponent, SummaryComponent],
    host: {
        class: 'flex flex-col gap-3'
    }
})
export class BarChartComponent {
    private readonly config: BarChartConfig = inject(BAR_CHART_CONFIG);

    private readonly chartConfig: ChartConfig = inject(CHART_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * What the chart shows, like 'Revenue and expenses 2026', which screen readers read for it and its table states as
     * its caption.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * What the categories are, like 'Month', the header of their column of the table.
     */
    readonly categoryLabel: InputSignal<string> = input.required<string>();

    /**
     * The categories, in their order along the axis, like the months of a year.
     */
    readonly categories: InputSignal<string[]> = input.required<string[]>();

    /**
     * The series, each with a value for every category.
     */
    readonly series: InputSignal<BarChartSeries[]> = input.required<BarChartSeries[]>();

    /**
     * How the values are written, like `{ style: 'currency', currency: 'EUR' }`. The default comes from
     * provideBarChartConfig.
     */
    readonly format: InputSignal<Intl.NumberFormatOptions> = input<Intl.NumberFormatOptions>(this.config.format);

    /**
     * The palette the series take their colors from, or the name of one of provideChartConfig. The default comes from
     * provideBarChartConfig, and without one there from provideChartConfig.
     */
    readonly palette: InputSignal<ChartPalette | string | undefined> = input<ChartPalette | string | undefined>(this.config.palette);

    /**
     * The height of the plot in px. The default comes from provideBarChartConfig.
     */
    readonly height: InputSignal<number> = input<number>(this.config.height);

    /**
     * The label of the details that show the values as a table. The default comes from provideBarChartConfig.
     */
    readonly tableLabel: InputSignal<string> = input<string>(this.config.tableLabel);

    // the box the svg is drawn in, whose width the chart takes once it is measured.
    private readonly plot: Signal<ElementRef<HTMLElement>> = viewChild.required<ElementRef<HTMLElement>>('plot');

    protected readonly width: WritableSignal<number> = signal(DEFAULT_WIDTH);

    /**
     * The index of the category the pointer or the focus is on, whose tooltip shows.
     */
    protected readonly activeIndex: WritableSignal<number | undefined> = signal(undefined);

    protected readonly tooltipClasses: string = TOOLTIP_CLASSES;

    protected readonly gridLineClasses: string = GRID_LINE_CLASSES;

    protected readonly zeroLineClasses: string = ZERO_LINE_CLASSES;

    protected readonly tickLabelGap: number = TICK_LABEL_GAP;

    protected readonly colors: Signal<string[]> = computed(() => {
        const palette: string[] = ChartPaletteUtilities.resolveColors(
            this.palette() ?? this.chartConfig.palette,
            this.series().length,
            this.chartConfig
        );
        return this.series().map((series, index) => series.color ?? palette[index] ?? '');
    });

    private readonly formatter: Signal<Intl.NumberFormat> = computed(() => new Intl.NumberFormat(this.locale, this.format()));

    private readonly ticks: Signal<ChartTicks> = computed(() => {
        const values: number[] = this.series().flatMap(series => series.values);
        return BarChartLayoutUtilities.resolveTicks(Math.min(0, ...values), Math.max(0, ...values), TICK_COUNT);
    });

    // the ticks write whole values without decimals, and large ones compact, like '20K', which keeps the axis narrow.
    private readonly tickFormatter: Signal<Intl.NumberFormat> = computed(() => {
        const ticks: ChartTicks = this.ticks();
        const largest: number = Math.max(...ticks.values.map(value => Math.abs(value)));
        const decimals: number = Math.max(0, -Math.floor(Math.log10(ticks.step)));
        return new Intl.NumberFormat(this.locale, {
            ...this.format(),
            minimumFractionDigits: 0,
            maximumFractionDigits: decimals,
            ...largest >= 10_000 ? { notation: 'compact' } : {}
        });
    });

    protected readonly left: Signal<number> = computed(() => {
        const formatter: Intl.NumberFormat = this.tickFormatter();
        const longest: number = Math.max(...this.ticks().values.map(value => formatter.format(value).length));
        return longest * CHARACTER_WIDTH + TICK_LABEL_GAP;
    });

    protected readonly svgHeight: Signal<number> = computed(() => this.height() + PADDING_TOP + PADDING_BOTTOM);

    protected readonly viewBox: Signal<string> = computed(() => `0 0 ${this.width()} ${this.svgHeight()}`);

    protected readonly plotTop: number = PADDING_TOP;

    protected readonly plotBottom: Signal<number> = computed(() => PADDING_TOP + this.height());

    protected readonly plotRight: Signal<number> = computed(() => this.width() - PADDING_RIGHT);

    protected readonly labelY: Signal<number> = computed(() => this.plotBottom() + PADDING_BOTTOM - 6);

    // the y of a value: the highest tick at the top of the plot, the lowest at its bottom.
    private readonly yOf: Signal<(value: number) => number> = computed(() => {
        const values: number[] = this.ticks().values;
        const low: number = values[0] ?? 0;
        const high: number = values.at(-1) ?? 1;
        const height: number = this.height();
        return value => PADDING_TOP + (high - value) / (high - low) * height;
    });

    protected readonly tickMarks: Signal<ChartTick[]> = computed(() => {
        const formatter: Intl.NumberFormat = this.tickFormatter();
        const yOf: (value: number) => number = this.yOf();
        return this.ticks().values.map(value => ({ y: yOf(value), label: formatter.format(value), zero: value === 0 }));
    });

    protected readonly groups: Signal<BarChartGroup[]> = computed(() => {
        const categories: string[] = this.categories();
        const series: BarChartSeries[] = this.series();
        this.validateSeries(categories, series);
        const colors: string[] = this.colors();
        const formatter: Intl.NumberFormat = this.formatter();
        const yOf: (value: number) => number = this.yOf();
        const baseline: number = yOf(0);
        const left: number = this.left();
        const band: number = Math.max(0, (this.plotRight() - left) / Math.max(1, categories.length));
        const barWidth: number = Math.min(BAR_MAX_WIDTH, (band * GROUP_SHARE - BAR_GAP * (series.length - 1)) / Math.max(1, series.length));
        const groupWidth: number = barWidth * series.length + BAR_GAP * (series.length - 1);
        // only every so many categories are labeled when their labels don't fit side by side
        const longest: number = Math.max(0, ...categories.map(category => category.length));
        const labelEvery: number = Math.max(1, Math.ceil((longest * CHARACTER_WIDTH + TICK_LABEL_GAP) / Math.max(1, band)));
        return categories.map((category, index) => {
            const x: number = left + index * band;
            const start: number = x + (band - groupWidth) / 2;
            const values: string[] = series.map(s => formatter.format(s.values[index] ?? 0));
            return {
                category,
                x,
                width: band,
                center: x + band / 2,
                bars: series.map((s, position) => ({
                    path: BarChartLayoutUtilities.resolveBarPath(
                        start + position * (barWidth + BAR_GAP),
                        barWidth,
                        baseline,
                        yOf(s.values[index] ?? 0),
                        BAR_RADIUS
                    ),
                    color: colors[position] ?? ''
                })),
                labeled: index % labelEvery === 0,
                values,
                description: `${category}: ${series.map((s, position) => `${s.name} ${values[position] ?? ''}`).join(', ')}`
            };
        });
    });

    // the tooltip stands above the plot, at the middle of its category, kept inside the chart.
    protected readonly tooltipLeft: Signal<number | undefined> = computed(() => {
        const index: number | undefined = this.activeIndex();
        const group: BarChartGroup | undefined = index == undefined ? undefined : this.groups()[index];
        if (group == undefined) {
            return undefined;
        }
        const half: number = 80;
        return Math.min(Math.max(group.center, half), Math.max(half, this.width() - half));
    });

    protected readonly activeGroup: Signal<BarChartGroup | undefined> = computed(() => {
        const index: number | undefined = this.activeIndex();
        return index == undefined ? undefined : this.groups()[index];
    });

    constructor() {
        const destroyRef: DestroyRef = inject(DestroyRef);
        afterNextRender(() => {
            const element: HTMLElement = this.plot().nativeElement;
            const observer: ResizeObserver = new ResizeObserver(() => this.width.set(Math.max(1, element.clientWidth)));
            observer.observe(element);
            this.width.set(Math.max(1, element.clientWidth));
            destroyRef.onDestroy(() => observer.disconnect());
        });
    }

    protected show(index: number): void {
        this.activeIndex.set(index);
    }

    protected hide(index: number): void {
        if (this.activeIndex() === index) {
            this.activeIndex.set(undefined);
        }
    }

    // a series with another number of values than there are categories draws bars that belong to none, so development
    // builds say so.
    private validateSeries(categories: string[], series: BarChartSeries[]): void {
        if (typeof ngDevMode !== 'undefined' && !ngDevMode) {
            return;
        }
        const wrong: BarChartSeries | undefined = series.find(s => s.values.length !== categories.length);
        if (wrong != undefined) {
            throw new Error(`The series "${wrong.name}" has ${wrong.values.length} values for ${categories.length} categories.`);
        }
    }
}