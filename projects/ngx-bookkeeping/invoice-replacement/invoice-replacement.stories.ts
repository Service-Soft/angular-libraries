import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { Meta, moduleMetadata, StoryObj } from '@storybook/angular';

import { InvoiceReplacement } from './invoice-replacement.model';

const OFFERED_NUMBERS: string[] = ['RE-2026-0009', 'RE-2026-0012'];

// the values of the form, which the form is no component of its own for.
const meta: Meta<Partial<InvoiceReplacement>> = {
    title: 'Bookkeeping/Invoice replacement',
    decorators: [moduleMetadata({ imports: [EntityFormComponent] })],
    render: args => ({
        props: { entity: InvoiceReplacement, value: { ...args } },
        template: '<ngx-entity-form class="block max-w-3xl" [entity]="entity" [value]="value" />'
    }),
    args: { offeredNumbers: OFFERED_NUMBERS }
};
export default meta;

type Story = StoryObj<Partial<InvoiceReplacement>>;

// which of the cancelled invoices offered a draft replaces.
export const Default: Story = {};

// several, whose numbers the user names.
export const Several: Story = { args: { replaces: 'OTHER', replacedNumbers: OFFERED_NUMBERS } };
