import { ButtonComponent } from '@service-soft/ui/button';
import { Meta, moduleMetadata, StoryObj } from '@storybook/angular';

import { ListItemComponent } from './list-item.component';
import { ListComponent } from './list.component';

const meta: Meta<ListComponent> = {
    title: 'UI/List',
    component: ListComponent,
    decorators: [moduleMetadata({ imports: [ListItemComponent, ButtonComponent] })],
    args: {
        bordered: true,
        striped: false,
        emptyText: 'No sessions'
    },
    render: args => ({
        props: args,
        template: `
            <ui-list class="max-w-2xl" [bordered]="bordered" [striped]="striped" [emptyText]="emptyText">
                <ui-list-item>
                    <span uiListItemTitle id="session-1">Firefox on Linux</span>
                    <span uiListItemSupporting>Berlin, last active today at 9:41</span>
                    <button ui-button uiListItemTrailing type="button" variant="outlined" aria-describedby="session-1">Log out</button>
                </ui-list-item>
                <ui-list-item>
                    <span uiListItemTitle id="session-2">Safari on iOS</span>
                    <span uiListItemSupporting>Hamburg, last active on December 12, 2026</span>
                    <button ui-button uiListItemTrailing type="button" variant="outlined" aria-describedby="session-2">Log out</button>
                </ui-list-item>
                <ui-list-item>
                    <span uiListItemTitle>An app with an API key</span>
                </ui-list-item>
            </ui-list>
        `
    })
};
export default meta;

type Story = StoryObj<ListComponent>;

export const Playground: Story = {};

// only the lines between the items, like a list on a card or in a section that has a border already.
export const Plain: Story = {
    args: { bordered: false }
};

// every second item with a faint background, for a long list of items that look alike, like log entries.
export const Striped: Story = {
    args: { striped: true }
};

// a list without items says so, in place of an empty box.
export const Empty: Story = {
    render: args => ({
        props: args,
        template: '<ui-list class="max-w-2xl" [bordered]="bordered" [emptyText]="emptyText"></ui-list>'
    })
};

// items that show more than a title, with content of their own below it.
export const Content: Story = {
    render: () => ({
        template: `
            <ui-list class="max-w-2xl">
                <ui-list-item>
                    <span uiListItemTitle>invoice-2026-041.pdf</span>
                    <dl class="grid gap-x-4 gap-y-1 text-body sm:grid-cols-[auto_1fr]">
                        <dt class="text-on-surface-variant">Conflict</dt>
                        <dd>Changed on both sides</dd>
                        <dt class="text-on-surface-variant">Path</dt>
                        <dd class="wrap-break-word">/Invoices/2026/invoice-2026-041.pdf</dd>
                    </dl>
                    <button ui-button uiListItemTrailing type="button" variant="outlined">Keep mine</button>
                    <button ui-button uiListItemTrailing type="button">Keep theirs</button>
                </ui-list-item>
            </ui-list>
        `
    })
};