import { signal, WritableSignal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { faShieldHalved } from '@fortawesome/free-solid-svg-icons/faShieldHalved';
import { faTooth } from '@fortawesome/free-solid-svg-icons/faTooth';
import { FilterTilesComponent } from '@service-soft/ui/filter-tiles';
import { applicationConfig, Meta, moduleMetadata, StoryObj } from '@storybook/angular';

import { CategoryOverviewGroup } from './category-overview-group.model';
import { CategoryOverviewComponent } from './category-overview.component';

const TREATMENTS: (CategoryOverviewGroup & { value: string })[] = [
    {
        value: 'prophylaxis',
        name: 'Prophylaxis',
        intro: 'Keeps your teeth healthy, so there is less to treat.',
        id: 'prophylaxis',
        items: [
            { title: 'Professional teeth cleaning', text: 'Removes plaque and tartar, also where a toothbrush can\'t reach.' },
            { title: 'Fissure sealing', text: 'Protects the grooves of the molars of children against caries.' },
            { title: 'Check-ups', text: 'Twice a year, so problems are found while they are still small.' },
            { title: 'Treatment of anxious patients', text: 'We take our time and go at your pace.', routerLink: '/anxious-patients' }
        ]
    },
    {
        value: 'implants',
        name: 'Implants',
        intro: 'Replaces missing teeth, firmly anchored in the jaw.',
        id: 'implants',
        items: [
            { title: 'Single tooth implant', text: 'Replaces one tooth without touching the ones next to it.' },
            { title: 'Implant-supported bridge', text: 'Several teeth in a row on two or more implants.' }
        ]
    }
];

const meta: Meta<CategoryOverviewComponent> = {
    title: 'UI/Category overview',
    component: CategoryOverviewComponent,
    decorators: [moduleMetadata({ imports: [FilterTilesComponent] }), applicationConfig({ providers: [provideRouter([])] })],
    args: {
        groups: TREATMENTS
    },
    render: args => ({
        props: args,
        template: '<ui-category-overview [groups]="groups" />'
    })
};
export default meta;

type Story = StoryObj<CategoryOverviewComponent>;

export const Playground: Story = {};

// the treatments page of a dental practice: the tiles filter the categories below them.
export const WithFilterTiles: Story = {
    render: () => {
        const chosen: WritableSignal<string[]> = signal([]);
        return {
            props: {
                chosen,
                options: [
                    { value: 'prophylaxis', label: 'Prophylaxis', icon: faShieldHalved, count: 3 },
                    { value: 'implants', label: 'Implants', icon: faTooth, count: 2 }
                ],
                filterGroups: (values: string[]) => TREATMENTS.filter(group => values.length === 0 || values.includes(group.value))
            },
            template: `
                <div class="grid gap-8">
                    <ui-filter-tiles label="Categories of treatments" [options]="options" [allCount]="5" [(value)]="chosen" />
                    <ui-category-overview [groups]="filterGroups(chosen())" />
                </div>
            `
        };
    }
};

// in a narrow column, the cards stand below each other.
export const Narrow: Story = {
    render: () => ({
        props: { groups: TREATMENTS },
        template: '<div class="max-w-sm"><ui-category-overview [groups]="groups" [headingLevel]="3" /></div>'
    })
};
// longer texts show their first two lines, and a button shows all of a text in its card.
export const WithLongTexts: Story = {
    render: () => ({
        props: {
            groups: [
                {
                    name: 'Prophylaxis',
                    items: [
                        {
                            title: 'Professional teeth cleaning',
                            text: 'Removes plaque and tartar, also where a toothbrush can\'t reach. The teeth are polished afterwards, '
                                + 'so new plaque sticks to them less easily, and a fluoride varnish hardens the enamel. '
                                + 'Once or twice a year is enough for most people.'
                        },
                        { title: 'Fissure sealing', text: 'Protects the grooves of the molars of children against caries.' },
                        {
                            title: 'Treatment of anxious patients',
                            text: 'We take our time and go at your pace. Before anything happens, we explain what we are going to do, '
                                + 'and you can stop at any moment with a sign we agree on.',
                            routerLink: '/anxious-patients'
                        }
                    ]
                }
            ]
        },
        template: '<ui-category-overview [groups]="groups" [textLines]="2" />'
    })
};