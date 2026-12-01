import { faBell } from '@fortawesome/free-solid-svg-icons/faBell';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent } from '@service-soft/ui/icon';
import { LinkComponent } from '@service-soft/ui/link';
import { Meta, moduleMetadata, StoryObj } from '@storybook/angular';

import { CountBadgeComponent } from './count-badge.component';

const RADIO: 'inline-radio' = 'inline-radio';

const meta: Meta<CountBadgeComponent> = {
    title: 'UI/Count badge',
    component: CountBadgeComponent,
    decorators: [moduleMetadata({ imports: [ButtonComponent, IconComponent, LinkComponent] })],
    argTypes: {
        color: { control: RADIO, options: ['neutral', 'primary', 'secondary', 'error', 'success'] },
        placement: { control: RADIO, options: ['inline', 'corner'] }
    },
    args: {
        count: 3,
        label: '3 pending approvals',
        max: 99,
        color: 'error',
        placement: 'inline'
    },
    render: args => ({
        props: args,
        template: `
            <a ui-link href="#approvals">
                Approvals
                <ui-count-badge [count]="count" [label]="label" [max]="max" [color]="color" [placement]="placement" />
            </a>
        `
    })
};
export default meta;

type Story = StoryObj<CountBadgeComponent>;

export const Playground: Story = {};

// after the text of a link, like one of the navigation, and on the icon of a button. The button is named by its
// aria-label alone, so the label says the count as well.
export const Placements: Story = {
    render: () => ({
        props: { bell: faBell },
        template: `
            <div class="flex flex-wrap items-center gap-6">
                <a ui-link href="#dashboard">Dashboard <ui-count-badge [count]="3" label="3 pending approvals" /></a>
                <button ui-button type="button" variant="text" iconOnly aria-label="Notifications, 12 unread">
                    <ui-count-badge placement="corner" [count]="12" label="12 unread"><ui-icon [icon]="bell" /></ui-count-badge>
                </button>
            </div>
        `
    })
};

// every color, and a count above max.
export const ColorsAndCap: Story = {
    render: () => ({
        props: { colors: ['neutral', 'primary', 'secondary', 'error', 'success'] },
        template: `
            <div class="flex flex-wrap items-center gap-4">
                @for (color of colors; track color) {
                    <ui-count-badge [color]="color" [count]="7" [label]="'7 ' + color" />
                }
                <ui-count-badge [count]="120" label="120 pending approvals" />
                <ui-count-badge [max]="9" [count]="12" label="12 pending approvals" />
            </div>
        `
    })
};

// on a colored surface, like a navbar in the primary color.
export const OnColor: Story = {
    render: () => ({
        template: `
            <div class="surface-primary flex flex-wrap items-center gap-4 rounded-card p-4">
                <a ui-link href="#dashboard">Dashboard <ui-count-badge [count]="3" label="3 pending approvals" /></a>
                <ui-count-badge color="neutral" [count]="5" label="5 new" />
            </div>
        `
    })
};

// nothing to count: the link alone.
export const Zero: Story = {
    args: { count: 0, label: 'No pending approvals' }
};