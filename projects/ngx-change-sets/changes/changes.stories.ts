import { Meta, StoryObj } from '@storybook/angular';

import { ChangesComponent } from './changes.component';
import { ValueChange } from './value-change.model';

// every kind of value: text, a number, a date, a list, an object, and values that are not there.
const CHANGES: ValueChange[] = [
    { key: 'status', previousValue: 'open', newValue: 'done' },
    { key: 'total', previousValue: 120.5, newValue: 99.9 },
    { key: 'deliveryDate', previousValue: '2026-10-10T00:00:00', newValue: '2026-10-14T00:00:00' },
    { key: 'labels', previousValue: ['urgent'], newValue: ['urgent', 'billing'] },
    {
        key: 'address',
        previousValue: { street: 'Main Street 1', city: 'Springfield' },
        newValue: { street: 'Elm Street 22', city: 'Riverside' }
    },
    { key: 'note', previousValue: undefined, newValue: 'Leave it at the door' }
];

const meta: Meta<ChangesComponent> = {
    title: 'Change sets/Changes',
    component: ChangesComponent,
    args: { changes: CHANGES },
    render: args => ({ props: args, template: '<ngx-changes class="max-w-3xl" [changes]="changes" />' })
};
export default meta;

type Story = StoryObj<ChangesComponent>;

export const Default: Story = {};