import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { Meta, moduleMetadata, StoryObj } from '@storybook/angular';
import { VatSaleQuestionModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { VAT_ITEM_QUESTION_ABROAD, VAT_ITEM_QUESTION_AT_HOME } from '../fixtures/bookkeeping.fixtures';
import { VatInvoice } from '../fixtures/vat-invoice.fixtures';

// an invoice of an app, whose items the field is one of.
const meta: Meta<Partial<VatInvoice>> = {
    title: 'Bookkeeping/VAT of an invoice item',
    decorators: [moduleMetadata({ imports: [EntityFormComponent] })],
    render: args => ({
        props: { entity: VatInvoice, value: { performanceDate: new Date(2027, 2, 31), ...args } },
        template: '<form class="max-w-3xl"><ngx-entity-form [entity]="entity" [value]="value" /></form>'
    })
};
export default meta;

type Story = StoryObj<Partial<VatInvoice>>;

function provideQuestion(question: VatSaleQuestionModel): ReturnType<typeof BookkeepingStoryUtilities.provideBackend> {
    return BookkeepingStoryUtilities.provideBackend({ 'GET vat-sale-question': BookkeepingStoryUtilities.getAnswer(question) });
}

// for a business in another EU country, which starts with the likely answer.
export const Abroad: Story = {
    args: { customerAddressData: { company: true, countryId: 'AT' }, items: [{ name: 'Hosting', vat: { rate: 0, categoryCode: 'E' } }] },
    decorators: [provideQuestion(VAT_ITEM_QUESTION_ABROAD)]
};

// for a customer in the country of the company, where there is nothing to do but for another rate.
export const AtHome: Story = {
    name: 'At home',
    args: {
        customerAddressData: { company: true, countryId: 'DE' },
        items: [{ name: 'Hosting', vat: { rate: 19, categoryCode: 'S' } }, { name: 'Book', vat: { rate: 7, categoryCode: 'S' } }]
    },
    decorators: [provideQuestion(VAT_ITEM_QUESTION_AT_HOME)]
};

// for a private customer abroad, where only the user knows what it was.
export const Unknown: Story = {
    args: { customerAddressData: { company: false, countryId: 'AT' }, items: [{ name: 'Advice', vat: { rate: 0, categoryCode: 'E' } }] },
    decorators: [provideQuestion({ ...VAT_ITEM_QUESTION_ABROAD, proposedKind: null })]
};

export const ReadOnly: Story = {
    name: 'Read only',
    render: args => ({
        props: { entity: VatInvoice, value: { performanceDate: new Date(2027, 2, 31), ...args } },
        template: '<form class="max-w-3xl"><ngx-entity-form readonly [entity]="entity" [value]="value" /></form>'
    }),
    args: { customerAddressData: { company: true, countryId: 'AT' }, items: [{ name: 'Hosting', vat: VAT_ITEM_QUESTION_ABROAD.kinds[0].vats[0] }] },
    decorators: [provideQuestion(VAT_ITEM_QUESTION_ABROAD)]
};
