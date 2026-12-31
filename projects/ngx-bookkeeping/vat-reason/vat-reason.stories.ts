import { signal, WritableSignal } from '@angular/core';
import { Meta, StoryObj } from '@storybook/angular';
import { ExpenseModel, ExpenseSupplierModel, VatPurchaseQuestionModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { HOSTING_EXPENSE, HOSTING_SUPPLIER, HOSTING_SUPPLIER_ID, VAT_COUNTRY_QUESTION, VAT_DOMESTIC_QUESTION, VAT_EU_QUESTION, VAT_EU_TAXED_QUESTION } from '../fixtures/bookkeeping.fixtures';
import { VatReasonComponent } from './vat-reason.component';
import { VatReason } from './vat-reason.model';

const meta: Meta<VatReasonComponent> = {
    title: 'Bookkeeping/VAT reason',
    component: VatReasonComponent
};
export default meta;

type Story = StoryObj<VatReasonComponent>;

const DAY: Date = new Date('2026-04-10T00:00:00.000Z');

function provideQuestion(question: VatPurchaseQuestionModel, expenses: ExpenseModel[] = []): ReturnType<typeof BookkeepingStoryUtilities.provideBackend> {
    return BookkeepingStoryUtilities.provideBackend({
        'GET vat-purchase-question': BookkeepingStoryUtilities.getAnswer(question),
        'GET expenses': BookkeepingStoryUtilities.getAnswer({ items: expenses, totalAmount: expenses.length })
    });
}

// a reason the story starts with, which the component changes.
function render(supplier: Partial<ExpenseSupplierModel>, inputs: string = '', start?: VatReason): Story['render'] {
    return () => {
        const reason: WritableSignal<VatReason | undefined> = signal(start);
        return {
            props: { reason, supplier, day: DAY, supplierId: HOSTING_SUPPLIER_ID },
            template: `<form class="max-w-3xl"><ngx-vat-reason [supplier]="supplier" [day]="day" [(reason)]="reason" ${inputs} /></form>`
        };
    };
}

// a supplier whose country nothing says. The fake backend answers the same for every country, unlike the api.
export const UnknownCountry: Story = { name: 'Unknown country', render: render({ name: 'Sample Ltd.' }), decorators: [provideQuestion(VAT_COUNTRY_QUESTION)] };

// a supplier that states its country, which the form of the expense shows with its other values.
export const FromTheEu: Story = { name: 'From the EU', render: render({ ...HOSTING_SUPPLIER, countryId: 'IE' }), decorators: [provideQuestion(VAT_EU_QUESTION)] };

// what the VAT is that a supplier from another country states.
export const WithVat: Story = {
    name: 'With VAT',
    render: render({ ...HOSTING_SUPPLIER, countryId: 'IE' }, '[rates]="[19]"'),
    decorators: [provideQuestion(VAT_EU_TAXED_QUESTION)]
};

// a supplier only the VAT ID of which says the country.
export const Domestic: Story = { render: render({ vatId: 'DE123456789' }), decorators: [provideQuestion(VAT_DOMESTIC_QUESTION)] };

// with the answer of its last document.
export const AnsweredBefore: Story = {
    name: 'Answered before',
    render: render(HOSTING_SUPPLIER, '[supplierId]="supplierId"'),
    decorators: [provideQuestion(VAT_EU_QUESTION, [HOSTING_EXPENSE])]
};

// for an expense recorded already, whose supplier states its country.
export const Recorded: Story = {
    render: render({ ...HOSTING_SUPPLIER, countryId: 'IE' }, 'recorded'),
    decorators: [provideQuestion({ ...VAT_EU_QUESTION, isRequired: false })]
};

export const ReadOnly: Story = {
    render: render(HOSTING_SUPPLIER, 'readonly', { vatKind: 'EU_SERVICE', owedRate: 19 }),
    decorators: [provideQuestion(VAT_EU_QUESTION)]
};