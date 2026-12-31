import { CardComponent } from '@service-soft/ui/card';
import { Meta, moduleMetadata, StoryObj } from '@storybook/angular';

import { MetricComponent } from './metric.component';

const meta: Meta<MetricComponent> = {
    title: 'UI/Metric',
    component: MetricComponent,
    decorators: [moduleMetadata({ imports: [CardComponent] })],
    args: {
        label: 'Bank balance',
        value: 12480.5,
        format: { style: 'currency', currency: 'EUR' },
        hint: 'as of 31.03.'
    },
    render: args => ({
        props: args,
        template: '<ui-metric [label]="label" [value]="value" [format]="format" [hint]="hint" />'
    })
};
export default meta;

type Story = StoryObj<MetricComponent>;

export const Playground: Story = {};

// the key figures of an overview side by side, a grid of your own, each on a card.
export const Overview: Story = {
    render: () => ({
        props: { format: { style: 'currency', currency: 'EUR' } },
        template: `
            <div class="grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <ui-card><ui-metric label="Revenue" hint="March" [value]="5100" [format]="format" /></ui-card>
                <ui-card><ui-metric label="Expenses" hint="March" [value]="2300" [format]="format" /></ui-card>
                <ui-card><ui-metric label="Result" hint="March" [value]="2800" [format]="format" /></ui-card>
                <ui-card><ui-metric label="Result" hint="2026 so far" [value]="-1250.75" [format]="format" /></ui-card>
            </div>
        `
    })
};

// a number without a unit, and one without a hint.
export const Formats: Story = {
    render: () => ({
        template: `
            <div class="grid max-w-3xl gap-8 sm:grid-cols-3">
                <ui-metric label="Open invoices" [value]="7" />
                <ui-metric label="Paid on time" [value]="0.92" [format]="{ style: 'percent' }" />
                <ui-metric label="Page views" hint="last 30 days" [value]="184200" [format]="{ notation: 'compact' }" />
            </div>
        `
    })
};