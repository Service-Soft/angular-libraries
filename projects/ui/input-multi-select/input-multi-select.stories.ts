import { InputOption } from '@service-soft/ui/input';
import { Meta, StoryObj } from '@storybook/angular';

import { InputMultiSelectComponent } from './input-multi-select.component';

const TOPPINGS: InputOption<string>[] = [
    { label: 'Cheese', value: 'cheese' },
    { label: 'Mushrooms', value: 'mushrooms' },
    { label: 'Olives', value: 'olives' },
    { label: 'Truffle', value: 'truffle', disabled: true }
];

// a long list, like the countries, which the user types to search.
const COUNTRIES: InputOption<string>[] = [
    'Austria',
    'Belgium',
    'Croatia',
    'Czechia',
    'Denmark',
    'Estonia',
    'Finland',
    'France',
    'Germany',
    'Greece',
    'Hungary',
    'Ireland',
    'Italy',
    'Latvia',
    'Lithuania',
    'Luxembourg',
    'Netherlands',
    'Poland',
    'Portugal',
    'Slovakia',
    'Slovenia',
    'Spain',
    'Sweden'
].map(country => ({ label: country, value: country }));

const meta: Meta<InputMultiSelectComponent<string>> = {
    title: 'UI/Input multi select',
    component: InputMultiSelectComponent,
    argTypes: {
        size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
        readonly: { control: 'boolean' }
    },
    args: {
        size: 'md',
        required: true,
        disabled: false,
        readonly: false
    },
    render: args => ({
        props: { ...args, options: TOPPINGS, value: ['cheese'] },
        template: `
            <div class="grid max-w-80 gap-2">
                <ui-input-multi-select
                    label="Toppings"
                    hint="Truffle is sold out"
                    placeholder="Choose toppings"
                    [options]="options"
                    [size]="size"
                    [required]="required"
                    [disabled]="disabled"
                    [readonly]="readonly"
                    [(value)]="value"
                />
                <p class="text-body-sm text-on-surface-variant">Value: {{ value }}</p>
            </div>
        `
    })
};
export default meta;

type Story = StoryObj<InputMultiSelectComponent<string>>;

export const Playground: Story = {};

export const States: Story = {
    render: () => ({
        props: { options: TOPPINGS },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-multi-select label="Empty" placeholder="Choose toppings" [required]="false" [options]="options" />
                <ui-input-multi-select label="Chosen" [value]="['cheese', 'olives']" [options]="options" />
                <ui-input-multi-select label="Read only" [value]="['cheese']" readonly [options]="options" />
                <ui-input-multi-select label="Disabled" [value]="['cheese']" disabled [options]="options" />
            </div>
        `
    })
};

// the native validation of the browser, with the error shown right away instead of once the user left the field.
export const Validation: Story = {
    render: () => ({
        props: { options: TOPPINGS },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-multi-select label="Toppings" placeholder="Choose toppings" [options]="options" [showValidationError]="true" />
            </div>
        `
    })
};

export const Sizes: Story = {
    render: () => ({
        props: { options: TOPPINGS },
        template: `
            <div class="grid max-w-80 gap-4">
                @for (size of ['sm', 'md', 'lg']; track size) {
                    <ui-input-multi-select label="Toppings" [value]="['cheese']" [options]="options" [size]="size" />
                }
            </div>
        `
    })
};

// typed in to search the options by their labels, for a long list; the chosen ones show again once the user leaves it.
export const Searchable: Story = {
    render: () => ({
        props: { options: COUNTRIES },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-multi-select label="Countries" searchable placeholder="Type to search" [options]="options" />
                <ui-input-multi-select label="Read only" searchable readonly [options]="options" [value]="['Germany', 'France']" />
            </div>
        `
    })
};