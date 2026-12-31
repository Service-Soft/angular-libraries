import { Meta, moduleMetadata, StoryObj } from '@storybook/angular';

import { StepMediaComponent } from './step-media.component';
import { StepComponent } from './step.component';
import { StepsComponent } from './steps.component';

const STEPS: string = `
    <ui-step heading="Sign up"><p>Fill in the form online, or come to the office on Tuesdays from 5 to 7 pm.</p></ui-step>
    <ui-step heading="Try it"><p>Train with any group for free for two weeks.</p></ui-step>
    <ui-step heading="Join"><p>Pick your department and pay the first fee.</p></ui-step>
    <ui-step heading="Get your card"><p>It opens the gym and gets you into every event.</p></ui-step>
`;

const meta: Meta<StepsComponent> = {
    title: 'UI/Steps',
    component: StepsComponent,
    decorators: [moduleMetadata({ imports: [StepComponent, StepMediaComponent] })],
    argTypes: {
        orientation: { control: 'inline-radio', options: ['vertical', 'horizontal'] },
        variant: { control: 'inline-radio', options: ['line', 'cards'] }
    },
    args: {
        orientation: 'vertical',
        variant: 'line'
    },
    render: args => ({
        props: args,
        template: `<ui-steps class="max-w-5xl" [orientation]="orientation" [variant]="variant">${STEPS}</ui-steps>`
    })
};
export default meta;

type Story = StoryObj<StepsComponent>;

export const Playground: Story = {};

export const Vertical: Story = {
    render: () => ({
        template: `<ui-steps class="max-w-xl">${STEPS}</ui-steps>`
    })
};

export const Horizontal: Story = {
    render: () => ({
        template: `<ui-steps class="max-w-5xl" orientation="horizontal">${STEPS}</ui-steps>`
    })
};

// horizontal steps in a list narrower than 48rem, like on a phone, stand below each other.
export const HorizontalNarrow: Story = {
    render: () => ({
        template: `<ui-steps class="max-w-sm" orientation="horizontal">${STEPS}</ui-steps>`
    })
};

// a drawing at the top of each step, equally high, so the numbers stay level next to each other.
export const WithMedia: Story = {
    render: () => ({
        props: { photos: ['/photo-1.svg', '/photo-2.svg', '/photo-3.svg', '/photo-4.svg'] },
        template: `
            <ui-steps class="max-w-5xl" orientation="horizontal">
                @for (heading of ['Sign up', 'Try it', 'Join', 'Get your card']; track heading; let index = $index) {
                    <ui-step [heading]="heading">
                        <ui-step-media class="h-32 rounded-card bg-primary-faint p-4">
                            <img class="h-full" [src]="photos[index]" alt="" />
                        </ui-step-media>
                        <p>Two weeks for free, then the fee of your department.</p>
                    </ui-step>
                }
            </ui-steps>
        `
    })
};

// on a colored surface, the numbers take its on- color.
export const OnColoredSurface: Story = {
    render: () => ({
        template: `
            <div class="surface-secondary max-w-5xl p-6">
                <ui-steps orientation="horizontal">${STEPS}</ui-steps>
            </div>
        `
    })
};
// a card for each step, its number tinted at the top, like the steps of a first visit.
export const Cards: Story = {
    render: () => ({
        template: `<ui-steps class="max-w-5xl" orientation="horizontal" variant="cards">${STEPS}</ui-steps>`
    })
};

// cards below each other, in a list narrower than 48rem, like on a phone.
export const CardsNarrow: Story = {
    render: () => ({
        template: `<ui-steps class="max-w-sm" orientation="horizontal" variant="cards">${STEPS}</ui-steps>`
    })
};

// on a colored surface, the cards and their numbers take its colors.
export const CardsOnColoredSurface: Story = {
    render: () => ({
        template: `
            <div class="surface-secondary max-w-5xl p-6">
                <ui-steps orientation="horizontal" variant="cards">${STEPS}</ui-steps>
            </div>
        `
    })
};