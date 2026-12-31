import { provideChartConfig } from '@service-soft/ui/chart';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';

import { BarChartSeries } from './bar-chart-series.model';
import { BarChartComponent } from './bar-chart.component';

const MONTHS: string[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const REVENUE_AND_EXPENSES: BarChartSeries[] = [
    { name: 'Revenue', values: [4200, 3800, 5100, 4700, 6200, 5900, 4300, 3900, 5600, 6100, 7000, 8400] },
    { name: 'Expenses', values: [2100, 2600, 2300, 3100, 2800, 2500, 2900, 2200, 3300, 2700, 3000, 4100] }
];

const RESULT: BarChartSeries[] = [
    { name: 'Result', values: [2100, 1200, -600, 1600, 3400, -900, 1400, 1700, 2300, -400, 4000, 4300] }
];

const REGIONS: string[] = ['North', 'East', 'South', 'West'];

const PRODUCTS: BarChartSeries[] = ['Courses', 'Workshops', 'Books', 'Coaching', 'Talks', 'Licenses', 'Support', 'Events']
    .map((name, index) => ({ name, values: REGIONS.map((_, region) => 20 + (index * 7 + region * 13) % 30) }));

const meta: Meta<BarChartComponent> = {
    title: 'UI/Bar Chart',
    component: BarChartComponent,
    args: {
        label: 'Revenue and expenses 2026',
        categoryLabel: 'Month',
        categories: MONTHS,
        series: REVENUE_AND_EXPENSES,
        format: { style: 'currency', currency: 'EUR' },
        height: 240
    },
    render: args => ({
        props: args,
        template: `
            <ui-bar-chart
                class="max-w-4xl"
                [label]="label"
                [categoryLabel]="categoryLabel"
                [categories]="categories"
                [series]="series"
                [format]="format"
                [height]="height"
            />
        `
    })
};
export default meta;

type Story = StoryObj<BarChartComponent>;

export const Playground: Story = {};

// values below 0 stand below the baseline, with their rounded end at the bottom.
export const NegativeValues: Story = {
    args: { label: 'Result 2026', series: RESULT }
};

// a single series has no legend, as the label of the chart names it.
export const OneSeries: Story = {
    args: { label: 'Revenue 2026', series: [REVENUE_AND_EXPENSES[0] ?? { name: '', values: [] }] }
};

// the palettes every chart has: the default one starts with the two colors of the brand, categorical has none of them
// and brand only those two.
export const Palettes: Story = {
    render: () => ({
        props: { regions: REGIONS, products: PRODUCTS, pair: REVENUE_AND_EXPENSES.map(series => ({ ...series, values: series.values.slice(0, 4) })) },
        template: `
            <div class="grid max-w-6xl gap-8 lg:grid-cols-2">
                <ui-bar-chart label="default" categoryLabel="Region" [categories]="regions" [series]="products" />
                <ui-bar-chart label="categorical" categoryLabel="Region" palette="categorical" [categories]="regions" [series]="products" />
                <ui-bar-chart label="brand" categoryLabel="Month" palette="brand" [categories]="['Jan', 'Feb', 'Mar', 'Apr']" [series]="pair" />
            </div>
        `
    })
};

// a gradient mixes as many steps as asked for from one color to another, here from the color of errors to the one of
// success in five steps, provided as a palette of its own.
export const Gradient: Story = {
    decorators: [applicationConfig({
        providers: [provideChartConfig({ palettes: { rating: { from: 'var(--color-error)', to: 'var(--color-success)' } } })]
    })],
    render: () => ({
        props: {
            series: ['1 star', '2 stars', '3 stars', '4 stars', '5 stars'].map((name, index) => ({ name, values: [3 + index, 5 + index * 2, 2 + index * 3] }))
        },
        template: `
            <ui-bar-chart
                class="max-w-4xl"
                label="Ratings by year"
                categoryLabel="Year"
                palette="rating"
                [categories]="['2024', '2025', '2026']"
                [series]="series"
            />
        `
    })
};

// a series can name its own color, and the others keep theirs from the palette.
export const CustomColors: Story = {
    args: {
        series: [
            { name: 'Revenue', values: REVENUE_AND_EXPENSES[0]?.values ?? [], color: 'var(--color-chart-6)' },
            { name: 'Expenses', values: REVENUE_AND_EXPENSES[1]?.values ?? [], color: 'var(--color-chart-8)' }
        ]
    }
};

// on a narrow screen only every so many categories are labeled, as their labels don't fit side by side.
export const Narrow: Story = {
    render: args => ({
        props: args,
        template: `
            <ui-bar-chart
                class="max-w-80"
                [label]="label"
                [categoryLabel]="categoryLabel"
                [categories]="categories"
                [series]="series"
                [format]="format"
            />
        `
    })
};