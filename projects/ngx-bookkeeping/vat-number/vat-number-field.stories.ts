import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { Meta, moduleMetadata, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';
import { VatNumberCheckDetailsModel, VatNumberResult } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { VAT_NUMBER_CHECK, VAT_NUMBER_CHECK_INVALID } from '../fixtures/bookkeeping.fixtures';
import { VatCustomer } from '../fixtures/vat-invoice.fixtures';

const VALID: VatNumberCheckDetailsModel = { ...VAT_NUMBER_CHECK, result: VatNumberResult.VALID, explanation: null };

// a customer of an app, whose VAT ID the user leaves the field with.
const meta: Meta<Partial<VatCustomer>> = {
    title: 'Bookkeeping/VAT ID of a customer',
    decorators: [moduleMetadata({ imports: [EntityFormComponent] })],
    render: args => ({
        props: { entity: VatCustomer, value: args },
        template: '<form class="max-w-3xl"><ngx-entity-form [entity]="entity" [value]="value" /></form>'
    }),
    args: { companyName: 'Muster GmbH', street: 'Ringstraße', number: '1', postcode: '1010', city: 'Wien', vatNumber: 'ATU12345678' },
    play: async ({ canvasElement }) => {
        const input: HTMLInputElement = await DomTestingUtilities.waitForElement(canvasElement, 'input[name="vatNumber"]');
        input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        await DomTestingUtilities.waitForElement(canvasElement, 'ngx-vat-number-field ui-callout');
    }
};
export default meta;

type Story = StoryObj<Partial<VatCustomer>>;

function provideCheck(check: VatNumberCheckDetailsModel): ReturnType<typeof BookkeepingStoryUtilities.provideBackend> {
    return BookkeepingStoryUtilities.provideBackend({
        'POST vat-number-checks': BookkeepingStoryUtilities.getAnswer(check),
        [`PUT vat-number-checks/${check.id}/explanation`]: BookkeepingStoryUtilities.getAnswer(VAT_NUMBER_CHECK)
    });
}

export const Valid: Story = { decorators: [provideCheck(VALID)] };

// one the user corrects, or explains.
export const Invalid: Story = { decorators: [provideCheck(VAT_NUMBER_CHECK_INVALID)] };

export const Unreachable: Story = {
    name: 'Office out of reach',
    decorators: [provideCheck({ ...VALID, result: VatNumberResult.OPEN })]
};
