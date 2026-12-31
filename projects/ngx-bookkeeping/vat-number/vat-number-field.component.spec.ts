import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, describe, expect, test } from 'vitest';
import { VatNumberCheckDetailsModel, VatNumberResult } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, toJson, VAT_NUMBER_CHECK, VAT_NUMBER_CHECK_INVALID } from '../fixtures/bookkeeping.fixtures';
import { VatCustomer } from '../fixtures/vat-invoice.fixtures';

const URL: string = `POST ${BOOKKEEPING_BASE_URL}/vat-number-checks`;
const VALID: VatNumberCheckDetailsModel = { ...VAT_NUMBER_CHECK, result: VatNumberResult.VALID, explanation: null };
const CUSTOMER: Partial<VatCustomer> = { companyName: 'Muster GmbH', street: 'Ringstraße', number: '1', postcode: '1010', city: 'Wien' };

type Rendered = { fixture: ComponentFixture<EntityFormComponent<VatCustomer>>, root: HTMLElement };

let root: HTMLElement | undefined;
let errors: unknown[] = [];

async function render(customer: Partial<VatCustomer>, readonly: boolean = false): Promise<Rendered> {
    errors = [];
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
    const fixture: ComponentFixture<EntityFormComponent<VatCustomer>> = TestBed.createComponent(EntityFormComponent<VatCustomer>);
    fixture.componentRef.setInput('entity', VatCustomer);
    fixture.componentRef.setInput('readonly', readonly);
    fixture.componentRef.setInput('value', customer);
    const element: HTMLElement = fixture.nativeElement as HTMLElement;
    root = element;
    document.body.append(element);
    // the code of the field loads only once it shows
    await import('./vat-number-field.component');
    await BookkeepingTestingUtilities.settle(fixture, {});
    return { fixture, root: element };
}

async function enter({ fixture, root: form }: Rendered, vatNumber: string, response: FakeAnswer): Promise<TestRequest[]> {
    const input: HTMLInputElement | null = form.querySelector('input[name="vatNumber"]');
    await BookkeepingTestingUtilities.type(fixture, input, vatNumber);
    input?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    return await BookkeepingTestingUtilities.settle(fixture, { [URL]: response });
}

function getAnswer({ root: form }: Rendered): string {
    return BookkeepingTestingUtilities.getText(form.querySelector('ngx-vat-number-field > [aria-live]'));
}

afterEach(() => root?.remove());

describe('VatNumberFieldComponent', () => {
    test('has the VAT ID checked once the user left the field, and once for the same one', async () => {
        const rendered: Rendered = await render(CUSTOMER);

        const [{ request }] = await enter(rendered, ' ATU12345678', { status: 200, body: toJson(VALID) });

        expect(request.body).toEqual({ vatNumber: 'ATU12345678', name: 'Muster GmbH', street: 'Ringstraße 1', postcode: '1010', city: 'Wien' });
        expect(getAnswer(rendered)).toContain('The VAT ID is valid, checked on');
        await expect(enter(rendered, 'ATU12345678', { status: 200, body: toJson(VALID) })).resolves.toEqual([]);
    });

    test('says nothing about a VAT ID that is typed over the checked one', async () => {
        const rendered: Rendered = await render(CUSTOMER);
        await enter(rendered, 'ATU12345678', { status: 200, body: toJson(VALID) });

        await BookkeepingTestingUtilities.type(rendered.fixture, rendered.root.querySelector<HTMLInputElement>('input[name="vatNumber"]'), 'ATU8');

        expect(getAnswer(rendered)).toBe('');
    });

    test('says what is wrong, and takes why the customer is a business all the same', async () => {
        const rendered: Rendered = await render(CUSTOMER);
        await enter(rendered, 'ATU12345678', { status: 200, body: toJson(VAT_NUMBER_CHECK_INVALID) });
        expect(getAnswer(rendered)).toContain(VAT_NUMBER_CHECK_INVALID.problem);

        const { fixture, root: form } = rendered;
        await BookkeepingTestingUtilities.type(fixture, form.querySelector('textarea'), ' Founded in March ');
        FormTestingUtilities.click(form, 'Save the answer');
        const path: string = `vat-number-checks/${VAT_NUMBER_CHECK_INVALID.id}/explanation`;
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
            [`PUT ${BOOKKEEPING_BASE_URL}/${path}`]: { status: 200, body: toJson(VAT_NUMBER_CHECK) }
        });

        expect(BookkeepingTestingUtilities.findRequest(requests, path)?.request.body).toEqual({ explanation: 'Founded in March' });
        expect(getAnswer(rendered)).toContain('you explained why the customer is a business');
        expect(form.querySelector('textarea')).toBeNull();
    });

    test('says that the office can\'t be reached', async () => {
        const rendered: Rendered = await render(CUSTOMER);

        await enter(rendered, 'ATU12345678', { status: 200, body: toJson({ ...VALID, result: VatNumberResult.OPEN }) });

        expect(getAnswer(rendered)).toContain('The office that checks VAT IDs can\'t be reached.');
    });

    test('has nothing checked in a form that is only read', async () => {
        const { fixture, root: form }: Rendered = await render({ ...CUSTOMER, vatNumber: 'ATU12345678' }, true);

        form.querySelector('input[name="vatNumber"]')?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));

        await expect(BookkeepingTestingUtilities.settle(fixture, {})).resolves.toEqual([]);
    });

    test.each([400, 403, 404, 409])('says nothing where the api answers %s, as it checks none, not this one or not for this user', async status => {
        const rendered: Rendered = await render(CUSTOMER);

        await enter(rendered, 'DE123456789', { status, body: {} });

        expect(getAnswer(rendered)).toBe('');
        expect(errors).toEqual([]);
    });

    test('hands any other error on, and asks nothing without a name to compare', async () => {
        const rendered: Rendered = await render({ ...CUSTOMER, companyName: undefined });
        await expect(enter(rendered, 'ATU12345678', { status: 500, body: {} })).resolves.toEqual([]);

        rendered.fixture.componentInstance.value.update(customer => ({ ...customer, companyName: 'Muster GmbH' }));
        await enter(rendered, 'ATU12345678', { status: 500, body: {} });

        expect(errors).toHaveLength(1);
    });
});
