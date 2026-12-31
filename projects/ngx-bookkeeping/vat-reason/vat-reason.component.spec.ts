import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { PopoverTestingUtilities } from 'testing/popover';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ExpenseModel, ExpenseSupplierModel, VatPurchaseQuestionModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, HOSTING_EXPENSE, HOSTING_SUPPLIER, HOSTING_SUPPLIER_ID, LICENSE_EXPENSE, toJson, VAT_COUNTRY_QUESTION, VAT_DOMESTIC_QUESTION, VAT_EU_QUESTION, VAT_EU_TAXED_QUESTION, VAT_NO_QUESTION } from '../fixtures/bookkeeping.fixtures';
import { VatReasonComponent } from './vat-reason.component';
import { VatReason } from './vat-reason.model';

const QUESTION: string = `GET ${BOOKKEEPING_BASE_URL}/vat-purchase-question`;

const EXPENSES: string = `GET ${BOOKKEEPING_BASE_URL}/expenses`;

const COUNTRY_LABEL: string = 'Country the supplier is based in';

const RATE_LABEL: string = 'VAT rate you owe';

const EU_LABEL: string = 'What did you buy?';

const DOMESTIC_LABEL: string = 'Why does the document state no VAT?';

const EU_KINDS: string[] = VAT_EU_QUESTION.kinds.map(({ displayName }) => displayName);

@Component({
    selector: 'ngx-host',
    template: `<ngx-vat-reason
        [supplier]="supplier()" [supplierId]="supplierId()" [day]="day()" [readonly]="readonly()" [recorded]="recorded()"
        [problem]="problem()" [forItems]="forItems()" [rates]="rates()" [(reason)]="reason"
    />`,
    imports: [VatReasonComponent]
})
class HostComponent {
    readonly supplier: WritableSignal<Partial<ExpenseSupplierModel> | undefined> = signal(undefined);
    readonly supplierId: WritableSignal<string | undefined> = signal(undefined);
    readonly day: WritableSignal<Date | undefined> = signal(new Date('2026-04-10T00:00:00.000Z'));
    readonly readonly: WritableSignal<boolean> = signal(false);
    readonly recorded: WritableSignal<boolean> = signal(false);
    readonly forItems: WritableSignal<boolean> = signal(false);
    readonly rates: WritableSignal<number[]> = signal([0]);
    readonly problem: WritableSignal<string | undefined> = signal(undefined);
    readonly reason: WritableSignal<VatReason | undefined> = signal(undefined);
}

let errors: unknown[];

function getAnswers(question: VatPurchaseQuestionModel, expenses: ExpenseModel[] = []): Record<string, FakeAnswer> {
    return {
        [QUESTION]: { status: 200, body: toJson(question) },
        [EXPENSES]: { status: 200, body: toJson({ items: expenses, totalAmount: expenses.length }) }
    };
}

async function render(
    answers: Record<string, FakeAnswer>,
    prepare?: (host: HostComponent) => void
): Promise<{ fixture: ComponentFixture<HostComponent>, host: HostComponent, root: HTMLElement, requests: TestRequest[] }> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    const host: HostComponent = fixture.componentInstance;
    prepare?.(host);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
    return { fixture, host, root, requests };
}

// what is saved of the reason.
function getChoice({ reason }: HostComponent): (string | number | undefined)[] {
    const { countryId, vatKind, owedRate }: VatReason = reason() ?? {};
    return [countryId, vatKind, owedRate];
}

function getQueries(requests: TestRequest[]): string[] {
    return requests.map(({ request }) => `${request.url.replace(`${BOOKKEEPING_BASE_URL}/`, '')}?${request.params.toString()}`);
}

// the answers offered, without the empty one a required select starts with.
function getKinds(root: HTMLElement): string[] {
    return [...root.querySelectorAll('select[name="vatKind"] option')].slice(1).map(({ textContent }) => textContent.trim());
}

function findKind(root: HTMLElement): string | undefined {
    return root.querySelector<HTMLSelectElement>('select[name="vatKind"]')?.selectedOptions[0]?.textContent.trim();
}

describe('VatReasonComponent', () => {
    let removePopovers: () => void;

    beforeEach(() => {
        errors = [];
        removePopovers = PopoverTestingUtilities.addPopovers();
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
                ErrorHandlerTestingUtilities.provideErrorList(errors)
            ]
        });
    });

    afterEach(() => {
        removePopovers();
        document.body.replaceChildren();
    });

    test('asks for the country first, and only then what was bought', async () => {
        const { fixture, host, root, requests } = await render(getAnswers(VAT_COUNTRY_QUESTION));

        expect(getQueries(requests)).toEqual(['vat-purchase-question?day=2026-04-10']);
        expect(getKinds(root)).toEqual([]);
        expect(FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL)?.ariaRequired).toBe('true');

        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL), 'Ireland');
        const asked: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_EU_QUESTION));

        expect(getQueries(asked)).toEqual(['vat-purchase-question?day=2026-04-10&countryId=IE']);
        expect(getKinds(root)).toEqual(EU_KINDS);
        expect(FormTestingUtilities.findLabelledSelect(root, EU_LABEL)?.required).toBe(true);
        expect(getChoice(host)).toEqual(['IE', undefined, undefined]);
    });

    test('takes the country the VAT ID starts with, and says so until the user chooses another', async () => {
        const { fixture, host, root, requests } = await render(getAnswers(VAT_EU_QUESTION), ({ supplier }) => supplier.set(HOSTING_SUPPLIER));

        expect(getQueries(requests)).toEqual(['vat-purchase-question?day=2026-04-10&countryId=IE']);
        expect(FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL)?.value).toBe('Ireland');
        expect(BookkeepingTestingUtilities.getText(root)).toContain('By its VAT ID.');
        await BookkeepingTestingUtilities.select(fixture, root, EU_LABEL, 'A service');
        expect(getChoice(host)).toEqual(['IE', 'EU_SERVICE', 19]);
        // what the answer means stays below it
        expect(BookkeepingTestingUtilities.getText(root)).toContain('Such as software, hosting, advertising or advice.');

        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL), 'Germany');
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_DOMESTIC_QUESTION));

        // what it means for one country is nothing for another
        expect(getChoice(host)).toEqual(['DE', undefined, undefined]);
        expect(BookkeepingTestingUtilities.getText(root)).toContain(DOMESTIC_LABEL);
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain('By its VAT ID.');

        // the choice of the user stays when the supplier is typed on
        host.supplier.set({ ...HOSTING_SUPPLIER, name: 'Example Hosting Limited', vatId: 'LU12345678' });
        await expect(BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_EU_QUESTION))).resolves.toEqual([]);
        expect(getChoice(host)).toEqual(['DE', undefined, undefined]);
    });

    test('follows the VAT ID while the user types it', async () => {
        const { fixture, host, root } = await render(getAnswers(VAT_COUNTRY_QUESTION));

        host.supplier.set({ vatId: 'DE123456789' });
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_DOMESTIC_QUESTION));
        await BookkeepingTestingUtilities.select(fixture, root, DOMESTIC_LABEL, 'It should state VAT and doesn\'t');
        expect(getChoice(host)).toEqual(['DE', 'NOT_STATED', undefined]);

        host.supplier.set({ vatId: 'IE1234567T' });
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_EU_QUESTION));
        expect(getChoice(host)).toEqual(['IE', undefined, undefined]);
        expect(getKinds(root)).toEqual(EU_KINDS);
    });

    test('leaves the country to the supplier once it states one, and asks again when it states another', async () => {
        const { fixture, host, root } = await render(getAnswers(VAT_EU_QUESTION), ({ supplier }) => supplier.set({ ...HOSTING_SUPPLIER, countryId: 'IE' }));
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain('Country');
        await BookkeepingTestingUtilities.select(fixture, root, EU_LABEL, 'A service');
        expect(getChoice(host)).toEqual(['IE', 'EU_SERVICE', 19]);

        host.supplier.set({ ...HOSTING_SUPPLIER, countryId: 'DE' });
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_DOMESTIC_QUESTION));

        expect(getQueries(requests)).toEqual(['vat-purchase-question?day=2026-04-10&countryId=DE']);
        expect(getChoice(host)).toEqual(['DE', undefined, undefined]);
        expect(findKind(root)).toBe('');
    });

    test('keeps asking for the country the user chose here, until the supplier states another', async () => {
        const { fixture, host, root } = await render(getAnswers(VAT_COUNTRY_QUESTION));
        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL), 'Ireland');
        // the form gives it to the supplier
        host.supplier.set({ countryId: 'IE' });
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_EU_QUESTION));
        expect(FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL)?.value).toBe('Ireland');

        host.supplier.set({ countryId: 'DE' });
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_DOMESTIC_QUESTION));
        expect(FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL)).toBeUndefined();
        expect(getChoice(host)).toEqual(['DE', undefined, undefined]);
    });

    test('asks for the rate only where several are possible, starting with the usual one', async () => {
        const { fixture, host, root } = await render(getAnswers(VAT_EU_QUESTION), ({ supplier }) => supplier.set(HOSTING_SUPPLIER));
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain(RATE_LABEL);

        await BookkeepingTestingUtilities.select(fixture, root, EU_LABEL, 'A service');
        await BookkeepingTestingUtilities.select(fixture, root, RATE_LABEL, '7%');
        expect(getChoice(host)).toEqual(['IE', 'EU_SERVICE', 7]);

        // land is taxed with one rate, and an exempt service with none
        await BookkeepingTestingUtilities.select(fixture, root, EU_LABEL, 'Land or a building in Germany');
        expect(getChoice(host)).toEqual(['IE', 'REAL_ESTATE', 19]);
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain(RATE_LABEL);
        await BookkeepingTestingUtilities.select(fixture, root, EU_LABEL, 'Something without German VAT');
        expect(getChoice(host)).toEqual(['IE', 'NONE', undefined]);
    });

    test('proposes the answer of the last document of the supplier, and says which', async () => {
        const { fixture, host, root, requests } = await render(getAnswers(VAT_EU_QUESTION, [LICENSE_EXPENSE, HOSTING_EXPENSE]), ({ supplier, supplierId }) => {
            supplier.set(HOSTING_SUPPLIER);
            supplierId.set(HOSTING_SUPPLIER_ID);
        });

        expect(getQueries(requests)[1]).toContain(`supplierId=${HOSTING_SUPPLIER_ID}`);
        expect(getChoice(host)).toEqual(['IE', 'EU_SERVICE', 19]);
        expect(findKind(root)).toBe('A service');
        const hint: string = 'The VAT treatment is filled in as for EH-2026-03, the last document of this supplier. Check that it applies here as well';
        expect(BookkeepingTestingUtilities.getText(root)).toContain(hint);

        await BookkeepingTestingUtilities.select(fixture, root, EU_LABEL, 'Something without German VAT');
        expect(getChoice(host)).toEqual(['IE', 'NONE', undefined]);
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain(hint);
    });

    test('keeps an answer the expense has already over the last one', async () => {
        const { host } = await render(getAnswers(VAT_EU_QUESTION, [HOSTING_EXPENSE]), ({ supplier, supplierId, reason }) => {
            supplier.set(HOSTING_SUPPLIER);
            supplierId.set(HOSTING_SUPPLIER_ID);
            reason.set({ vatKind: 'NONE' });
        });

        expect(getChoice(host)).toEqual(['IE', 'NONE', undefined]);
        expect(host.reason()?.questions?.[0]?.proposedBy).toBeUndefined();
    });

    test.each<[string, Record<string, FakeAnswer>]>([
        ['books that don\'t ask', getAnswers({ ...VAT_EU_QUESTION, isRequired: false })],
        ['an api without the route', { [QUESTION]: { status: 404 } }]
    ])('shows nothing for %s', async (_, answers) => {
        const { host, root, requests } = await render(answers, ({ supplier, supplierId }) => {
            supplier.set(HOSTING_SUPPLIER);
            supplierId.set(HOSTING_SUPPLIER_ID);
        });

        expect(BookkeepingTestingUtilities.getText(root)).toBe('');
        expect(root.querySelector('input')).toBeNull();
        // so the form doesn't ask for the reasons of the items
        expect(host.reason()?.questions ?? []).toEqual([{ rate: 0, isAsked: false, kinds: [] }]);
        // the last expenses aren't loaded for nothing
        expect(requests).toHaveLength(1);
        expect(errors).toEqual([]);
    });

    test('shows an answer in books that no longer ask', async () => {
        const { root } = await render(getAnswers({ ...VAT_EU_QUESTION, isRequired: false }), ({ supplier, reason }) => {
            supplier.set(HOSTING_SUPPLIER);
            reason.set({ vatKind: 'EU_SERVICE', owedRate: 19 });
        });

        expect(findKind(root)).toBe('A service');
    });

    test('only shows the reason to read it', async () => {
        const { root } = await render(getAnswers(VAT_EU_QUESTION), ({ supplier, readonly, reason }) => {
            supplier.set(HOSTING_SUPPLIER);
            readonly.set(true);
            reason.set({ vatKind: 'EU_SERVICE', owedRate: 19 });
        });

        expect(BookkeepingTestingUtilities.getText(root))
            .toBe('Country the supplier is based in Ireland What did you buy? A service VAT rate you owe 19%');
        expect(root.querySelector('input')).toBeNull();
    });

    test('shows no country to read beside a supplier that states it', async () => {
        const { root } = await render(getAnswers(VAT_EU_QUESTION), ({ supplier, readonly, reason }) => {
            supplier.set({ ...HOSTING_SUPPLIER, countryId: 'IE' });
            readonly.set(true);
            reason.set({ vatKind: 'NONE' });
        });

        expect(BookkeepingTestingUtilities.getText(root)).toBe('What did you buy? Something without German VAT');
    });

    test('asks nothing to read an expense without a reason', async () => {
        const { root, requests } = await render(getAnswers(VAT_EU_QUESTION), ({ supplier, readonly }) => {
            supplier.set(HOSTING_SUPPLIER);
            readonly.set(true);
        });

        expect(requests).toEqual([]);
        expect(BookkeepingTestingUtilities.getText(root)).toBe('');
    });

    test('asks for a recorded expense in any books, and leaves a country the supplier states', async () => {
        const { root } = await render(getAnswers({ ...VAT_EU_QUESTION, isRequired: false }), ({ supplier, recorded }) => {
            supplier.set({ ...HOSTING_SUPPLIER, countryId: 'IE' });
            recorded.set(true);
        });

        expect(getKinds(root)).toEqual(EU_KINDS);
        expect(FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL)).toBeUndefined();
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe('Country the supplier is based in Ireland');
    });

    test('lets the user correct a country only the VAT ID of a recorded expense says', async () => {
        const { root } = await render(getAnswers(VAT_EU_QUESTION), ({ supplier, recorded }) => {
            supplier.set(HOSTING_SUPPLIER);
            recorded.set(true);
        });

        expect(FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL)?.value).toBe('Ireland');
    });

    test('leaves the answer to the items, and gives them what they can choose from and the proposal', async () => {
        const { host, root } = await render(getAnswers(VAT_EU_QUESTION, [HOSTING_EXPENSE]), ({ supplier, supplierId, forItems }) => {
            supplier.set(HOSTING_SUPPLIER);
            supplierId.set(HOSTING_SUPPLIER_ID);
            forItems.set(true);
        });

        expect(getKinds(root)).toEqual([]);
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain(RATE_LABEL);
        expect(BookkeepingTestingUtilities.getText(root)).toContain('The VAT treatment is filled in as for EH-2026-03');
        const proposed: object = { proposed: { vatKind: 'EU_SERVICE', owedRate: 19 }, proposedBy: 'EH-2026-03' };
        expect(host.reason()?.questions).toEqual([{ rate: 0, isAsked: true, kinds: toJson(VAT_EU_QUESTION.kinds), ...proposed }]);
    });

    test('proposes no answer the api doesn\'t offer', async () => {
        const kinds: VatPurchaseQuestionModel['kinds'] = VAT_EU_QUESTION.kinds.filter(({ name }) => name !== 'EU_SERVICE');
        const { host } = await render(getAnswers({ ...VAT_EU_QUESTION, kinds }, [HOSTING_EXPENSE]), ({ supplier, supplierId, forItems }) => {
            supplier.set(HOSTING_SUPPLIER);
            supplierId.set(HOSTING_SUPPLIER_ID);
            forItems.set(true);
        });

        expect(host.reason()?.questions).toEqual([{ rate: 0, isAsked: true, kinds: toJson(kinds) }]);
    });

    test('drops a proposal the api no longer offers on another day', async () => {
        const { fixture, host } = await render(getAnswers(VAT_EU_QUESTION, [HOSTING_EXPENSE]), ({ supplier, supplierId, forItems }) => {
            supplier.set(HOSTING_SUPPLIER);
            supplierId.set(HOSTING_SUPPLIER_ID);
            forItems.set(true);
        });
        expect(host.reason()?.questions?.[0]?.proposedBy).toBe('EH-2026-03');

        const kinds: VatPurchaseQuestionModel['kinds'] = VAT_EU_QUESTION.kinds.filter(({ name }) => name !== 'EU_SERVICE');
        host.day.set(new Date('2027-04-10T00:00:00.000Z'));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers({ ...VAT_EU_QUESTION, kinds }, [HOSTING_EXPENSE]));

        expect(host.reason()?.questions).toEqual([{ rate: 0, isAsked: true, kinds: toJson(kinds) }]);
    });

    test('asks for each VAT rate of the items what it means, once', async () => {
        const answers: Record<string, FakeAnswer> = {
            ...getAnswers(VAT_EU_QUESTION, [
                { ...HOSTING_EXPENSE, documentNumber: 'EH-2026-05', totals: [{ rate: 19, net: '10', tax: '1.9', vatKind: 'SUPPLIER_VAT' }] },
                HOSTING_EXPENSE
            ]),
            [`${QUESTION}?rate=19`]: { status: 200, body: toJson(VAT_EU_TAXED_QUESTION) }
        };
        const { fixture, host, root, requests } = await render(answers, ({ supplier, supplierId, forItems, rates }) => {
            supplier.set(HOSTING_SUPPLIER);
            supplierId.set(HOSTING_SUPPLIER_ID);
            forItems.set(true);
            rates.set([]);
        });
        // no item has a rate yet
        expect(requests).toEqual([]);

        host.rates.set([19]);
        expect(getQueries(await BookkeepingTestingUtilities.settle(fixture, answers))[0]).toBe('vat-purchase-question?day=2026-04-10&countryId=IE&rate=19');
        host.rates.set([0, 19]);
        const asked: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(getQueries(asked)).toEqual(['vat-purchase-question?day=2026-04-10&countryId=IE']);

        expect(host.reason()?.questions?.map(({ rate, kinds, proposed }) => [rate, kinds.length, proposed?.vatKind])).toEqual([
            [0, VAT_EU_QUESTION.kinds.length, 'EU_SERVICE'],
            [19, VAT_EU_TAXED_QUESTION.kinds.length, 'SUPPLIER_VAT']
        ]);
        // both documents it is filled in from
        expect(root.querySelectorAll('ui-callout')).toHaveLength(2);
    });

    test('asks only for the country of an amount with VAT, once that says that it is none from abroad', async () => {
        const { fixture, host, root } = await render(getAnswers(VAT_COUNTRY_QUESTION), ({ rates }) => rates.set([19]));

        await BookkeepingTestingUtilities.choose(fixture, FormTestingUtilities.findLabelledCombobox(root, COUNTRY_LABEL), 'Germany');
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_NO_QUESTION));

        expect(host.reason()).toEqual({ countryId: 'DE', isCountryChosen: true, questions: [{ rate: 19, isAsked: false, kinds: [] }] });
        expect(getKinds(root)).toEqual([]);
    });

    test('tries again after an error, and asks nothing twice', async () => {
        const { fixture, host, requests } = await render({ [QUESTION]: { status: 503 } }, ({ supplier }) => supplier.set(HOSTING_SUPPLIER));
        expect(requests).toHaveLength(1);
        host.rates.set([0, 7]);
        await expect(BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_EU_QUESTION))).resolves.toHaveLength(2);
        host.rates.set([7]);
        await expect(BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_EU_QUESTION))).resolves.toEqual([]);
        expect(errors).toHaveLength(1);
    });

    test('hands an error of the api to the ErrorHandler', async () => {
        const { root } = await render({ [QUESTION]: { status: 503 } }, ({ supplier }) => supplier.set(HOSTING_SUPPLIER));

        expect(errors).toHaveLength(1);
        expect(BookkeepingTestingUtilities.getText(root)).toBe('');
    });
});