import { signal } from '@angular/core';
import { faBaby } from '@fortawesome/free-solid-svg-icons/faBaby';
import { faShieldHalved } from '@fortawesome/free-solid-svg-icons/faShieldHalved';
import { faTeethOpen } from '@fortawesome/free-solid-svg-icons/faTeethOpen';
import { faTooth } from '@fortawesome/free-solid-svg-icons/faTooth';
import { Meta, StoryObj } from '@storybook/angular';

import { FilterTileOption } from './filter-tile-option.model';
import { FilterTilesComponent } from './filter-tiles.component';

// the control of the inputs with a few values, a literal type, which storybook takes as a control
const RADIO: 'inline-radio' = 'inline-radio';

const CATEGORIES: FilterTileOption<string>[] = [
    { value: 'prophylaxis', label: 'Prophylaxis', icon: faShieldHalved, count: 4 },
    { value: 'implants', label: 'Implants', icon: faTooth, count: 3 },
    { value: 'orthodontics', label: 'Orthodontics', icon: faTeethOpen, count: 2 },
    { value: 'kids', label: 'Kids', icon: faBaby, count: 5 }
];

const meta: Meta<FilterTilesComponent<string>> = {
    title: 'UI/Filter tiles',
    component: FilterTilesComponent,
    argTypes: {
        color: { control: RADIO, options: ['primary', 'secondary'] },
        layout: { control: RADIO, options: ['wrap', 'grid'] },
        size: { control: RADIO, options: ['md', 'lg'] },
        countDisplay: { control: RADIO, options: ['number', 'label'] },
        multiple: { control: 'boolean' },
        showLabel: { control: 'boolean' }
    },
    args: {
        color: 'primary',
        layout: 'wrap',
        size: 'md',
        countDisplay: 'number',
        multiple: false,
        showLabel: false
    },
    render: args => ({
        props: { ...args, options: CATEGORIES, chosen: signal<string[]>([]) },
        template: `
            <div class="grid gap-4">
                <ui-filter-tiles
                    label="Categories"
                    [options]="options"
                    [allCount]="14"
                    [color]="color"
                    [layout]="layout"
                    [size]="size"
                    [countDisplay]="countDisplay"
                    [multiple]="multiple"
                    [showLabel]="showLabel"
                    [(value)]="chosen"
                />
                <p class="text-body-sm text-on-surface-variant">Chosen: {{ chosen().join(', ') || 'everything' }}</p>
            </div>
        `
    })
};
export default meta;

type Story = StoryObj<FilterTilesComponent<string>>;

export const Playground: Story = {};

// one tile chosen, in both colors.
export const Chosen: Story = {
    render: () => ({
        props: { options: CATEGORIES },
        template: `
            <div class="grid gap-6">
                <ui-filter-tiles label="Categories" [options]="options" [allCount]="14" [value]="['implants']" />
                <ui-filter-tiles label="Categories" color="secondary" [options]="options" [allCount]="14" [value]="['implants']" />
            </div>
        `
    })
};

// several tiles chosen at once.
export const Multiple: Story = {
    render: () => ({
        props: { options: CATEGORIES },
        template: '<ui-filter-tiles label="Categories" multiple [options]="options" [value]="[\'prophylaxis\', \'kids\']" />'
    })
};

// without icons and counts, the tiles only have their labels; a long one wraps.
export const LabelsOnly: Story = {
    render: () => ({
        props: {
            options: [
                { value: 'news', label: 'News' },
                { value: 'events', label: 'Events' },
                { value: 'board', label: 'Messages of the board of the club' }
            ]
        },
        template: '<div class="max-w-md"><ui-filter-tiles label="Kinds of posts" [options]="options" /></div>'
    })
};
// large tiles of one width, above a list of cards: a tile is never wider than the others, also in a row that isn't full.
export const LargeGrid: Story = {
    render: () => ({
        props: { options: CATEGORIES },
        template: '<ui-filter-tiles label="Categories" layout="grid" size="lg" [options]="options" [allCount]="14" />'
    })
};

// the label above the large tiles of a grid, and the counts in words, like the categories above a list of treatments.
export const WithLabelAndWords: Story = {
    render: () => ({
        props: { options: CATEGORIES },
        template: `
            <ui-filter-tiles
                label="Choose a category"
                showLabel
                countDisplay="label"
                layout="grid"
                size="lg"
                [options]="options"
                [allCount]="14"
            />
        `
    })
};