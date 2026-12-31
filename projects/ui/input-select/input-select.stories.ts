import { faPlus } from '@fortawesome/free-solid-svg-icons/faPlus';
import { InputOption } from '@service-soft/ui/input';
import { Meta, StoryObj } from '@storybook/angular';

import { InputSelectComponent } from './input-select.component';

const SIZES: InputOption<string>[] = [
    { label: 'Small', value: 'S' },
    { label: 'Medium', value: 'M' },
    { label: 'Large', value: 'L' },
    { label: 'Extra large', value: 'XL', disabled: true }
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

const meta: Meta<InputSelectComponent<string>> = {
    title: 'UI/Input select',
    component: InputSelectComponent,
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
        props: { ...args, options: SIZES, value: 'M' },
        template: `
            <div class="grid max-w-80 gap-2">
                <ui-input-select
                    label="Shirt size"
                    hint="Extra large is sold out"
                    placeholder="Choose a size"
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

type Story = StoryObj<InputSelectComponent<string>>;

export const Playground: Story = {};

export const States: Story = {
    render: () => ({
        props: { options: SIZES },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-select label="Empty" placeholder="Choose a size" [required]="false" [options]="options" />
                <ui-input-select label="Chosen" value="M" [options]="options" />
                <ui-input-select label="Read only" value="M" readonly [options]="options" />
                <ui-input-select label="Disabled" value="M" disabled [options]="options" />
            </div>
        `
    })
};

// the native validation of the browser, with the errors shown right away instead of once the user left a field.
export const Validation: Story = {
    render: () => ({
        props: {
            options: SIZES,
            validateInStock: (value: string | undefined) => value === 'L' ? 'Large is back next week.' : undefined
        },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-select label="Shirt size" placeholder="Choose a size" [options]="options" [showValidationError]="true" />
                <ui-input-select
                    label="Second shirt"
                    value="L"
                    [options]="options"
                    [customValidation]="validateInStock"
                    [showValidationError]="true"
                />
            </div>
        `
    })
};

export const Sizes: Story = {
    render: () => ({
        props: { options: SIZES },
        template: `
            <div class="grid max-w-80 gap-4">
                @for (size of ['sm', 'md', 'lg']; track size) {
                    <ui-input-select label="Shirt size" value="M" [options]="options" [size]="size" />
                }
            </div>
        `
    })
};

// the last entry of the list adds what is missing, and stays below the options while the user scrolls and searches.
export const Action: Story = {
    render: () => ({
        props: { options: COUNTRIES, action: { label: 'Add a country', icon: faPlus } },
        template: '<ui-input-select class="max-w-80" label="Country" searchable [options]="options" [action]="action" />'
    })
};

// typed in to search the options by their labels, for a long list; the chosen ones show again once the user leaves it.
export const Searchable: Story = {
    render: () => ({
        props: { options: COUNTRIES },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-select label="Country" searchable placeholder="Type to search" [options]="options" />
                <ui-input-select label="Read only" searchable readonly [options]="options" value="Germany" />
            </div>
        `
    })
};

// options that say more about themselves in the list, while the field shows the label alone.
export const Descriptions: Story = {
    render: () => ({
        props: {
            options: [
                { label: 'Basic', value: 'basic', description: 'One user and 5 GB, for trying it out.' },
                { label: 'Team', value: 'team', description: 'Up to 20 users who share their files, with a backup every night and support by email.' },
                { label: 'Custom', value: 'custom', disabled: true, description: 'Not offered in your country yet.' }
            ]
        },
        template: `
            <div class="grid max-w-96 gap-4">
                <ui-input-select label="Plan" [options]="options" value="team" />
                <ui-input-select label="Searched plan" searchable [options]="options" />
            </div>
        `
    })
};