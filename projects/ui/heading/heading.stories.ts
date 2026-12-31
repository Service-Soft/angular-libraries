import { LinkComponent } from '@service-soft/ui/link';
import { Meta, moduleMetadata, StoryObj } from '@storybook/angular';

import { HeadingComponent } from './heading.component';

const meta: Meta<HeadingComponent> = {
    title: 'UI/Heading',
    component: HeadingComponent,
    decorators: [moduleMetadata({ imports: [LinkComponent] })],
    argTypes: {
        level: { control: 'inline-radio', options: [1, 2, 3, 4, 5, 6] },
        size: { control: 'inline-radio', options: [undefined, 'display', 'headline', 'title', 'label-lg', 'label'] }
    },
    args: {
        level: 2
    },
    render: args => ({
        props: args,
        template: '<ui-heading [level]="level" [size]="size">Prices</ui-heading>'
    })
};
export default meta;

type Story = StoryObj<HeadingComponent>;

export const Playground: Story = {};

// every level, each in the size of its level.
export const Levels: Story = {
    render: () => ({
        template: `
            <div class="grid gap-2">
                <ui-heading [level]="1">Level 1</ui-heading>
                <ui-heading [level]="2">Level 2</ui-heading>
                <ui-heading [level]="3">Level 3</ui-heading>
                <ui-heading [level]="4">Level 4</ui-heading>
                <ui-heading [level]="5">Level 5</ui-heading>
                <ui-heading [level]="6">Level 6</ui-heading>
            </div>
        `
    })
};

// every size, whatever the level, like the title of a card that stays a title wherever the page puts it.
export const Sizes: Story = {
    render: () => ({
        template: `
            <div class="grid gap-2">
                <ui-heading size="display" [level]="2">Display</ui-heading>
                <ui-heading size="headline" [level]="2">Headline</ui-heading>
                <ui-heading size="title" [level]="2">Title</ui-heading>
                <ui-heading size="label-lg" [level]="2">Label large</ui-heading>
                <ui-heading size="label" [level]="2">Label</ui-heading>
            </div>
        `
    })
};

// the content is your own, like the link of the title of an article.
export const WithLink: Story = {
    render: () => ({
        template: `
            <ui-heading [level]="2">
                <a ui-link appearance="subtle" href="https://example.com/news/summer-party">Summer party on July 12</a>
            </ui-heading>
        `
    })
};