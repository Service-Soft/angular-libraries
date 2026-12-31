import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FakeAnswer } from 'testing/http';
import { afterEach, describe, expect, test } from 'vitest';
import { VatSaleQuestionModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, toJson, VAT_ITEM_QUESTION_ABROAD, VAT_ITEM_QUESTION_AT_HOME } from '../fixtures/bookkeeping.fixtures';
import { VatInvoice, VatInvoiceItem } from '../fixtures/vat-invoice.fixtures';

const QUESTION: string = 'What did you sell?';
const URL: string = `GET ${BOOKKEEPING_BASE_URL}/vat-sale-question`;
const RECIPIENT_ID: string = 'b0000001-0000-4000-8000-000000000071';

type Rendered = {
    fixture: ComponentFixture<EntityFormComponent<VatInvoice>>,
    root: HTMLElement,
    requests: TestRequest[]
};

let root: HTMLElement | undefined;
let errors: unknown[] = [];

function answer(question: VatSaleQuestionModel): FakeAnswer {
    return { status: 200, body: toJson(question) };
}

async function render(invoice: Partial<VatInvoice>, response: FakeAnswer, readonly: boolean = false): Promise<Rendered> {
    errors = [];
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
    const fixture: ComponentFixture<EntityFormComponent<VatInvoice>> = TestBed.createComponent(EntityFormComponent<VatInvoice>);
    fixture.componentRef.setInput('entity', VatInvoice);
    fixture.componentRef.setInput('readonly', readonly);
    fixture.componentRef.setInput('value', { performanceDate: new Date(2027, 2, 31), ...invoice });
    const element: HTMLElement = fixture.nativeElement as HTMLElement;
    root = element;
    document.body.append(element);
    // the code of the field loads only once it shows
    await import('./vat-sale-field.component');
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, { [URL]: response });
    return { fixture, root: element, requests };
}

function itemOf(vat?: VatInvoiceItem['vat']): VatInvoiceItem {
    const item: Partial<VatInvoiceItem> = { name: 'Hosting', vat };
    return Object.assign(new VatInvoiceItem(), item);
}

function getVats(fixture: Rendered['fixture']): (VatInvoiceItem['vat'] | undefined)[] | undefined {
    return fixture.componentInstance.value().items?.map(({ vat }) => vat);
}

afterEach(() => root?.remove());

describe('VatSaleFieldComponent', () => {
    test('asks once for all items of a new draft, by the customer it names, and starts with the likely answer', async () => {
        const { fixture, root: form, requests } = await render(
            { recipientId: RECIPIENT_ID, items: [itemOf(), itemOf()] },
            answer(VAT_ITEM_QUESTION_ABROAD)
        );

        expect(requests.map(({ request }) => request.params.toString())).toEqual([
            'day=2027-03-31&countryId=AT&isBusiness=true&vatNumber=ATU12345678'
        ]);
        const [service] = VAT_ITEM_QUESTION_ABROAD.kinds;
        expect(getVats(fixture)).toEqual([service.vats[0], service.vats[0]]);
        expect(BookkeepingTestingUtilities.getText(form)).toContain(service.description);
        expect(errors).toEqual([]);
    });

    test('takes the VAT of what the user chooses, and the rate where several apply', async () => {
        const { fixture, root: form } = await render(
            { customerAddressData: { company: true, countryId: 'AT' }, items: [itemOf()] },
            answer(VAT_ITEM_QUESTION_ABROAD)
        );

        await BookkeepingTestingUtilities.select(fixture, form, QUESTION, 'Something taxed in Germany');
        expect(getVats(fixture)).toEqual([{ rate: 19, categoryCode: 'S', kind: 'TAXED_HERE' }]);

        await BookkeepingTestingUtilities.select(fixture, form, 'VAT', '7%');
        expect(getVats(fixture)).toEqual([{ rate: 7, categoryCode: 'S', kind: 'TAXED_HERE' }]);
    });

    test('asks again for another country, and proposes what is likely there', async () => {
        const { fixture, root: form } = await render(
            { customerAddressData: { company: true, countryId: 'DE' }, items: [itemOf()] },
            answer(VAT_ITEM_QUESTION_AT_HOME)
        );
        expect(getVats(fixture)?.[0]?.kind).toBe('TAXED_HERE');

        const country: HTMLInputElement | null = form.querySelector('input[name$="countryId"]');
        await BookkeepingTestingUtilities.type(fixture, country, 'AT');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, { [URL]: answer(VAT_ITEM_QUESTION_ABROAD) });

        expect(requests.map(({ request }) => request.params.get('countryId'))).toEqual(['AT']);
        expect(getVats(fixture)?.[0]?.kind).toBe('SERVICE_TO_EU');
    });

    test('asks again for a customer it asked about before, as the books may have changed', async () => {
        const { fixture, root: form } = await render(
            { customerAddressData: { company: true, countryId: 'AT' }, items: [itemOf()] },
            answer(VAT_ITEM_QUESTION_ABROAD)
        );
        const country: HTMLInputElement | null = form.querySelector('input[name$="countryId"]');
        await BookkeepingTestingUtilities.type(fixture, country, 'DE');
        await BookkeepingTestingUtilities.settle(fixture, { [URL]: answer(VAT_ITEM_QUESTION_AT_HOME) });

        await BookkeepingTestingUtilities.type(fixture, country, 'AT');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, { [URL]: answer(VAT_ITEM_QUESTION_ABROAD) });

        expect(requests.map(({ request }) => request.params.get('countryId'))).toEqual(['AT']);
    });

    test('leaves the item without VAT until the user says what a private customer abroad bought', async () => {
        const { fixture, root: form } = await render(
            { customerAddressData: { company: false, countryId: 'AT' }, items: [itemOf({ rate: 0, categoryCode: 'E' })] },
            answer({ ...VAT_ITEM_QUESTION_ABROAD, proposedKind: null })
        );

        expect(getVats(fixture)).toEqual([undefined]);
        expect(form.querySelector('[role="combobox"][aria-required="true"]')).not.toBeNull();
    });

    test('shows what an issued invoice says, which it never changes', async () => {
        const vat: VatInvoiceItem['vat'] = { rate: 0, categoryCode: 'E', exemptionReason: '§ 4 Nr. 21 UStG' };
        const { fixture } = await render(
            { customerAddressData: { company: true, countryId: 'AT' }, items: [itemOf(vat)] },
            answer(VAT_ITEM_QUESTION_ABROAD),
            true
        );

        expect(getVats(fixture)).toEqual([vat]);
    });

    test.each([
        ['books that ask nothing', answer({ question: '', kinds: [], proposedKind: null, isRequired: false })],
        ['an api without the route', { status: 404, body: {} }],
        ['a user who may not read the books', { status: 403, body: {} }]
    ])('shows nothing and keeps the VAT for %s', async (_, response) => {
        const vat: VatInvoiceItem['vat'] = { rate: 0, categoryCode: 'E', exemptionReason: '§ 19 UStG' };
        const { fixture, root: form } = await render({ recipientId: RECIPIENT_ID, items: [itemOf(vat)] }, response);

        expect(getVats(fixture)).toEqual([vat]);
        expect(form.querySelector('ngx-vat-sale-field')?.childElementCount).toBe(0);
        expect(errors).toEqual([]);
    });

    test('hands an error of the api on', async () => {
        await render({ recipientId: RECIPIENT_ID, items: [itemOf()] }, { status: 500, body: {} });

        expect(errors).toHaveLength(1);
    });
});
