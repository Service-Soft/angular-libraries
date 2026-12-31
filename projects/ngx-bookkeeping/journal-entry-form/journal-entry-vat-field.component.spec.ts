import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, ErrorHandler, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { FormTestingUtilities } from 'testing/form';
import { describe, expect, test, vi } from 'vitest';
import { PostingRuleSetModel, VatCase, VatMethod } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, BOOKKEEPING_BASE_URL, GOODS_ABROAD_ID, RENTED_ID, REVENUE_ABROAD_ID, toJson, VAT_ABROAD_ACCOUNTS, VAT_ABROAD_RULE_SET, VAT_ACCOUNT_IDS, VAT_PURCHASE_ACCOUNTS, VAT_STATED_KINDS, VAT_UNCHARGED_KINDS } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntry } from './journal-entry.entity';

const { bank, receivables, revenue, outputTax, rent } = ACCOUNT_IDS;
const { inputTax, waitingTax, discount, buyerVat, buyerInputTax, importVat } = VAT_ACCOUNT_IDS;

// revenue of a customer abroad, on an account for one kind and on one that leaves the kind open.
const TO_EU: string = REVENUE_ABROAD_ID;
const ABROAD: string = VAT_ACCOUNT_IDS.assetSales;
const RULE_SET: PostingRuleSetModel = {
    ...VAT_ABROAD_RULE_SET,
    rules: {
        ...VAT_ABROAD_RULE_SET.rules,
        revenueAccounts: [...VAT_ABROAD_RULE_SET.rules.revenueAccounts, { categoryCode: 'AE', rate: 0, accountId: ABROAD }]
    }
};

// debit above zero, credit below, as an entry balances to zero.
type Line = [accountId: string, amount: number];

@Component({
    template: '<form><ngx-entity-form [entity]="entity" [(value)]="value" /></form>',
    imports: [EntityFormComponent]
})
class HostComponent {
    readonly entity: typeof JournalEntry = JournalEntry;

    readonly value: WritableSignal<Partial<JournalEntry>> = signal({});
}

function entryOf(lines: Line[], values: Partial<JournalEntry> = {}, method: VatMethod = VatMethod.INVOICED): Partial<JournalEntry> {
    const day: Date = new Date(2026, 2, 10);
    return {
        currency: 'EUR',
        text: 'Hosting',
        documentDate: day,
        postingDate: day,
        vatBooks: {
            methods: [{ method, validFrom: new Date('2026-01-01T00:00:00.000Z') }],
            ruleSets: [RULE_SET],
            purchaseAccounts: VAT_PURCHASE_ACCOUNTS,
            unchargedKinds: VAT_UNCHARGED_KINDS,
            statedKinds: VAT_STATED_KINDS,
            paymentAccounts: { questions: [], paidFromAccountIds: [], costAccountIds: [] }
        },
        lines: lines.map(([accountId, amount]) => amount < 0 ? { accountId, credit: -amount } : { accountId, debit: amount }),
        ...values
    };
}

async function render(entry: Partial<JournalEntry>, status: number = 200): Promise<ComponentFixture<HostComponent>> {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.value.set(entry);
    await settle(fixture, status);
    return fixture;
}

async function settle(fixture: ComponentFixture<HostComponent>, status: number = 200): Promise<void> {
    await BookkeepingTestingUtilities.settle(fixture, { [`GET ${BOOKKEEPING_BASE_URL}/accounts`]: { status, body: toJson(VAT_ABROAD_ACCOUNTS) } });
    await BookkeepingTestingUtilities.render(fixture);
}

function getRoot(fixture: ComponentFixture<HostComponent>): HTMLElement {
    return fixture.nativeElement as HTMLElement;
}

function getStatus(fixture: ComponentFixture<HostComponent>): string {
    return BookkeepingTestingUtilities.getText(getRoot(fixture).querySelector('ngx-journal-entry-vat-field [role="status"]'));
}

function getButtons(fixture: ComponentFixture<HostComponent>): string[] {
    return [...getRoot(fixture).querySelectorAll('ngx-journal-entry-vat-field button')].map(button => button.textContent.trim());
}

// whether the browser would submit the form, as far as the VAT goes
function isValid(fixture: ComponentFixture<HostComponent>): boolean {
    return getRoot(fixture).querySelector('ngx-journal-entry-vat-field input:invalid') == undefined;
}

const SALE: Line[] = [[receivables, 1190], [revenue, -1000], [outputTax, -190]];
const PURCHASE: Line[] = [[rent, 1000], [inputTax, 190], [bank, -1190]];
const SERVICE: Line[] = [[rent, 100], [buyerInputTax, 19], [buyerVat, -19], [bank, -100]];
const PERFORMED: Partial<JournalEntry> = { performanceStart: new Date(2026, 1, 28) };

describe('JournalEntryVatFieldComponent', () => {
    test.each<[string, Partial<JournalEntry>, string]>([
        ['a sale', entryOf(SALE), '19 % VAT on €1,000.00: €190.00. Counts in March 2026.'],
        [
            'a sale of work that is done later',
            entryOf(SALE, { performanceStart: new Date(2026, 3, 1), performanceEnd: new Date(2026, 3, 30) }),
            '19 % VAT on €1,000.00: €190.00. Counts in April 2026.'
        ],
        [
            'a sale nobody paid, by payments',
            entryOf([[receivables, 1190], [revenue, -1000], [waitingTax, -190]], {}, VatMethod.RECEIVED),
            '19 % VAT on €1,000.00: €190.00. Counts once the customer pays.'
        ],
        [
            'a service for a business abroad',
            entryOf([[receivables, 1000], [TO_EU, -1000]], PERFORMED),
            '€1,000.00 sold without VAT: A service for a business in another EU country, § 3a (2) UStG. Counts in February 2026.'
        ],
        [
            'such a service paid before the month of its work',
            entryOf([[bank, 1000], [TO_EU, -1000]], { performanceStart: new Date(2026, 3, 1), performanceEnd: new Date(2026, 3, 30) }),
            '€1,000.00 sold without VAT: A service for a business in another EU country, § 3a (2) UStG.'
        ],
        ['a purchase', entryOf(PURCHASE, { postedOn: new Date(2026, 2, 12) }), '19 % VAT to deduct on €1,000.00: €190.00. Counts in March 2026.'],
        [
            'a purchase posted in another month',
            entryOf(PURCHASE, { postedOn: new Date(2026, 3, 2) }),
            '19 % VAT to deduct on €1,000.00: €190.00. The month depends on the day you received the document.'
        ],
        [
            'a payment to the tax office',
            entryOf([[outputTax, 190], [bank, -190]]),
            '-€190.00 on 1776 Output tax 19 % is paid, refunded or moved, which changes the VAT of no month.'
        ],
        [
            'a service whose VAT the company owes',
            entryOf(SERVICE, { ...PERFORMED, vatPurchaseKind: 'EU_SERVICE' }),
            // eslint-disable-next-line stylistic/max-len -- the text as it shows
            'You owe 19 % VAT on €100.00 yourself: €19.00. Counts in the month the work was done in. If you paid before, it counts in the month of the payment. 19 % VAT to deduct on €100.00: €19.00. Counts in the same month.'
        ],
        [
            'import VAT nobody said the day of',
            entryOf([[importVat, 57], [bank, -57]]),
            'Import VAT to deduct: €57.00. Counts in the month customs charged it in. Enter above when it was delivered or done.'
        ],
        [
            'the credit note of such a service',
            entryOf(SERVICE.map(([account, amount]) => [account, -amount]), { ...PERFORMED, vatPurchaseKind: 'EU_SERVICE' }),
            'You owe 19 % VAT on -€100.00 yourself: -€19.00. Counts in March 2026. 19 % VAT to deduct on -€100.00: -€19.00. Counts in March 2026.'
        ]
    ])('says what %s means for the VAT', async (_, entry, text) => {
        const fixture: ComponentFixture<HostComponent> = await render(entry);
        expect(getStatus(fixture)).toBe(text);
        expect(getButtons(fixture)).toEqual(['Something else applies']);
    });

    test.each<[string, Partial<JournalEntry>, string, string | undefined]>([
        [
            'revenue booked with its VAT',
            entryOf([[bank, 1190], [revenue, -1190]]),
            '8400 Revenue 19 % is for amounts with 19 % VAT, but no line has that VAT.',
            'Split off 19 % VAT'
        ],
        [
            'revenue booked without its VAT',
            entryOf([[bank, 1190], [revenue, -1000]]),
            '8400 Revenue 19 % is for amounts with 19 % VAT, but no line has that VAT.',
            'Add 19 % VAT'
        ],
        [
            'VAT that waits for the customer',
            entryOf(SALE, {}, VatMethod.RECEIVED),
            'The customer hasn\'t paid yet, so the VAT isn\'t owed yet. Until then it belongs on 1766 Output tax not due 19 %.',
            'Book it on 1766 Output tax not due 19 %'
        ],
        [
            'VAT that is owed already',
            entryOf([[bank, 1190], [revenue, -1000], [waitingTax, -190]]),
            'This VAT is owed already, so it belongs on 1776 Output tax 19 %.',
            'Book it on 1776 Output tax 19 %'
        ],
        [
            'VAT of another amount',
            entryOf([[bank, 1180], [revenue, -1000], [outputTax, -180]]),
            'The VAT on 1776 Output tax 19 % is €180.00, but 19 % of the revenue is €190.00. Correct the amounts.',
            undefined
        ],
        [
            'money of a customer, by payments',
            entryOf([[bank, 1190], [receivables, -1190]], {}, VatMethod.RECEIVED),
            // eslint-disable-next-line stylistic/max-len -- the text as it shows
            'A customer pays here, which makes the VAT of their invoice owed. Match the bank transaction with the invoice instead, and the VAT is worked out for you.',
            undefined
        ],
        [
            'input tax nobody owes',
            entryOf([[rent, 100], [buyerInputTax, 19], [bank, -119]]),
            '1577 Input tax of VAT owed as the buyer 19 % is for input tax of VAT you owe yourself, but no line owes that VAT.',
            undefined
        ],
        ['VAT without its amount', entryOf([[receivables, 100], [inputTax, 19], [rent, -119]]), 'The lines don\'t show what the VAT is for.', undefined]
    ])('says what is wrong with %s, and corrects it where only one way is right', async (_, entry, text, fix) => {
        const fixture: ComponentFixture<HostComponent> = await render(entry);
        // the tone, for screen readers
        expect(getStatus(fixture)).toBe(`Warning ${text}`);
        expect(getButtons(fixture)).toEqual([...fix == undefined ? [] : [fix], 'Something else applies']);
        expect(isValid(fixture)).toBe(false);
        if (fix == undefined) {
            return;
        }
        FormTestingUtilities.click(getRoot(fixture), fix);
        await settle(fixture);
        expect(getStatus(fixture)).toContain('19 % VAT on €1,000.00: €190.00.');
        expect(isValid(fixture)).toBe(true);
        // the button is gone, and the focus on what the lines say now
        expect(document.activeElement?.getAttribute('role')).toBe('status');
        expect(getButtons(fixture)).toEqual(['Something else applies']);
    });

    test('lets the user describe the VAT, starting with what the lines say, and take it from the lines again', async () => {
        const fixture: ComponentFixture<HostComponent> = await render(entryOf(SALE));
        FormTestingUtilities.click(getRoot(fixture), 'Something else applies');
        await settle(fixture);
        expect(getStatus(fixture)).toBe('');
        expect(isValid(fixture)).toBe(true);
        expect(FormTestingUtilities.findLabelledInput(getRoot(fixture), 'Amount before VAT')?.value).toBe('1000');
        expect(fixture.componentInstance.value().vatRecords).toMatchObject([{ case: VatCase.TAXED, rate: 19, net: 1000, tax: 190 }]);

        FormTestingUtilities.click(getRoot(fixture), 'Take it from the lines');
        await settle(fixture);
        expect(getStatus(fixture)).toBe('19 % VAT on €1,000.00: €190.00. Counts in March 2026.');
        expect(FormTestingUtilities.findLabelledInput(getRoot(fixture), 'Amount before VAT')).toBeUndefined();
    });

    test('offers only the accounts that fit what the user describes, and says when there is none', async () => {
        const fixture: ComponentFixture<HostComponent> = await render(entryOf(SALE));
        const root: HTMLElement = getRoot(fixture);
        const missing: string = 'The posting rules of the fiscal year name no account for this VAT. Add one there first.';
        const describeAs: (record: Partial<JournalEntryVatRecord>) => Promise<string | undefined> = async record => {
            fixture.componentInstance.value.update(value => ({
                ...value,
                vatRecords: value.vatRecords?.map(current => ({ ...current, ...record }))
            }));
            await settle(fixture);
            return fixture.componentInstance.value().vatRecords?.[0]?.accountId;
        };
        const getOptions: () => Promise<string[]> = async () => {
            await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledCombobox(root, 'VAT account'), '1');
            return [...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim());
        };
        FormTestingUtilities.click(root, 'Something else applies');
        await settle(fixture);
        expect(FormTestingUtilities.findLabelledCombobox(root, 'VAT account')?.value).toBe('1776 Output tax 19 %');
        expect(root.textContent).not.toContain(missing);

        // the account chosen before goes once it doesn't fit any more
        await expect(describeAs({ due: 'PAYMENT' })).resolves.toBeUndefined();
        await expect(getOptions()).resolves.toEqual([expect.stringContaining('19 %')]);
        await expect(describeAs({ accountId: waitingTax })).resolves.toBe(waitingTax);
        await expect(describeAs({ due: 'ENTRY' })).resolves.toBe(waitingTax);
        await expect(describeAs({ rate: 16 })).resolves.toBeUndefined();
        expect(root.textContent).toContain(missing);
        await describeAs({ rate: 19 });
        expect(root.textContent).not.toContain(missing);
    });

    test('asks what was sold without VAT where the account leaves it open', async () => {
        const fixture: ComponentFixture<HostComponent> = await render(entryOf([[receivables, 1000], [ABROAD, -1000]], PERFORMED));
        const root: HTMLElement = getRoot(fixture);
        const uncharged: string = 'Something else sold without VAT, such as to a business abroad';
        const isFormValid: () => boolean = () => root.querySelector('form')?.checkValidity() === true;
        expect(isFormValid()).toBe(false);
        fixture.componentInstance.value.update(value => ({
            ...value,
            vatSource: 'RECORDS',
            vatRecords: [{ case: VatCase.UNCHARGED, net: 1000, due: 'ENTRY' }]
        }));
        await settle(fixture);
        expect(root.textContent).toContain(uncharged);
        // it charges no VAT, so there is none to name
        for (const label of ['VAT rate in %', 'VAT', 'VAT account']) {
            expect(FormTestingUtilities.findLabelledInput(root, label)).toBeUndefined();
        }
        expect(isFormValid()).toBe(false);
        await BookkeepingTestingUtilities.select(fixture, root, 'What was sold', 'Something taxed outside the EU');
        await settle(fixture);
        expect(isFormValid()).toBe(true);
        expect(fixture.componentInstance.value().vatRecords).toMatchObject([{ case: VatCase.UNCHARGED, saleKind: 'OUTSIDE_EU', net: 1000 }]);
        // there is no VAT that could wait for the payment
        const waiting: string = 'Not yet, only once it is paid';
        await expect(BookkeepingTestingUtilities.select(fixture, root, 'It counts', waiting)).rejects.toThrow('There is no option');
    });

    test('offers something else sold without VAT only where the api knows what that can be', async () => {
        const entry: Partial<JournalEntry> = entryOf([[receivables, 1000], [ABROAD, -1000]], {
            ...PERFORMED,
            vatSource: 'RECORDS',
            vatRecords: [{ case: VatCase.EXEMPT, net: 1000, due: 'ENTRY' }]
        });
        const uncharged: string = 'Something else sold without VAT, such as to a business abroad';
        const known: ComponentFixture<HostComponent> = await render(entry);
        await BookkeepingTestingUtilities.select(known, getRoot(known), 'It is', uncharged);
        expect(known.componentInstance.value().vatRecords).toMatchObject([{ case: VatCase.UNCHARGED }]);
        known.destroy();

        TestBed.resetTestingModule();
        const unknown: ComponentFixture<HostComponent> = await render({
            ...entry,
            ...entry.vatBooks == undefined ? {} : { vatBooks: { ...entry.vatBooks, unchargedKinds: [] } }
        });
        await expect(BookkeepingTestingUtilities.select(unknown, getRoot(unknown), 'It is', uncharged)).rejects.toThrow('There is no option');
    });

    test('takes the VAT ID of a customer abroad, which goods need and a service may lack', async () => {
        const label: string = 'VAT ID of the customer';
        const fixture: ComponentFixture<HostComponent> = await render(entryOf([[receivables, 1000], [TO_EU, -1000]], PERFORMED));
        const root: HTMLElement = getRoot(fixture);
        const isFormValid: () => boolean = () => root.querySelector('form')?.checkValidity() === true;
        const findField: () => HTMLInputElement | undefined = () => FormTestingUtilities.findLabelledInput(root, label);
        expect(root.textContent).toContain('Leave it empty while the customer hasn\'t told it.');
        expect([findField()?.required, isFormValid()]).toEqual([false, true]);

        fixture.componentInstance.value.set(entryOf([[receivables, 1000], [GOODS_ABROAD_ID, -1000]], PERFORMED));
        await settle(fixture);
        expect(root.textContent).toContain('It is free of VAT only with it.');
        expect([findField()?.required, isFormValid()]).toEqual([true, false]);
        await BookkeepingTestingUtilities.type(fixture, findField(), 'ATU12345678');
        expect([fixture.componentInstance.value().vatCustomerNumber, isFormValid()]).toEqual(['ATU12345678', true]);

        // the record the user goes on with keeps it, and asks for it by what was sold
        FormTestingUtilities.click(root, 'Something else applies');
        await settle(fixture);
        expect([findField()?.value, findField()?.required]).toEqual(['ATU12345678', true]);
        await BookkeepingTestingUtilities.select(fixture, root, 'What was sold', 'A service for a business in another EU country, § 3a (2) UStG');
        await settle(fixture);
        expect(findField()?.required).toBe(false);
        await BookkeepingTestingUtilities.select(fixture, root, 'What was sold', 'Something taxed outside the EU');
        await settle(fixture);
        expect(findField()).toBeUndefined();
    });

    test('offers what a return states apart of something exempt, and of something with VAT the user describes', async () => {
        const fixture: ComponentFixture<HostComponent> = await render(entryOf([[receivables, 1000], [RENTED_ID, -1000]], PERFORMED));
        const root: HTMLElement = getRoot(fixture);
        expect(root.querySelector('form')?.checkValidity()).toBe(true);
        expect(root.textContent).toContain('The VAT return states it apart from the rest.');
        await BookkeepingTestingUtilities.select(fixture, root, 'What was sold', 'The rent of land or a building');
        expect(fixture.componentInstance.value().vatStatedKind).toBe('EXEMPT_RENT');

        fixture.componentInstance.value.set(entryOf(SALE));
        await settle(fixture);
        expect(root.textContent).not.toContain('What was sold');
        FormTestingUtilities.click(root, 'Something else applies');
        await settle(fixture);
        await BookkeepingTestingUtilities.select(fixture, root, 'What was sold', 'A digital service for a private customer');
        expect(fixture.componentInstance.value().vatRecords).toMatchObject([{ case: VatCase.TAXED, statedKind: 'DIGITAL_FOR_PRIVATE_EU' }]);
    });

    test('asks about money received before the VAT only once the company started to charge it', async () => {
        const fixture: ComponentFixture<HostComponent> = await render(entryOf(SALE));
        const root: HTMLElement = getRoot(fixture);
        const isAsked: () => boolean = () => root.textContent.includes('The customer paid it before the company charged VAT');
        FormTestingUtilities.click(root, 'Something else applies');
        await settle(fixture);
        expect(isAsked()).toBe(false);

        fixture.componentInstance.value.update(({ vatBooks, ...value }) => ({
            ...value,
            ...vatBooks == undefined ? {} : { vatBooks: { ...vatBooks, methods: vatBooks.methods.map(method => ({ ...method, before: VatMethod.NO_VAT })) } }
        }));
        await settle(fixture);
        expect(isAsked()).toBe(true);

        // what will not be paid wasn't received either
        fixture.componentInstance.value.update(value => ({
            ...value,
            vatRecords: value.vatRecords?.map(record => ({ ...record, net: -1000, tax: -190, writtenOff: true }))
        }));
        await settle(fixture);
        expect(isAsked()).toBe(false);

        fixture.componentInstance.value.update(value => ({
            ...value,
            vatRecords: value.vatRecords?.map(record => ({ ...record, case: VatCase.INPUT_TAX, net: 1000, tax: 190, writtenOff: undefined }))
        }));
        await settle(fixture);
        expect(isAsked()).toBe(false);
    });

    test('asks only for what the lines leave open', async () => {
        const fixture: ComponentFixture<HostComponent> = await render(entryOf(PURCHASE, { postedOn: new Date(2026, 3, 2) }));
        expect(FormTestingUtilities.findLabelledInput(getRoot(fixture), 'Received on')).toBeDefined();
        fixture.componentInstance.value.update(value => ({ ...value, vatReceivedOn: new Date(2026, 3, 1) }));
        await settle(fixture);
        expect(getStatus(fixture)).toContain('Counts in April 2026.');

        fixture.componentInstance.value.set(entryOf([[discount, 20], [outputTax, 3.8], [receivables, -23.8]]));
        await settle(fixture);
        expect(FormTestingUtilities.findLabelledInput(getRoot(fixture), 'Received on')).toBeUndefined();
        expect(getRoot(fixture).textContent).toContain('The VAT is taken back because');
    });

    test('asks what was bought and when it was done, and what is described of it', async () => {
        const fixture: ComponentFixture<HostComponent> = await render(entryOf(SERVICE));
        const root: HTMLElement = getRoot(fixture);
        const isFormValid: () => boolean = () => root.querySelector('form')?.checkValidity() === true;
        expect(FormTestingUtilities.findLabelledInput(root, 'Done from')?.required).toBe(true);
        expect(root.textContent).toContain('What was bought');
        expect(isFormValid()).toBe(false);
        fixture.componentInstance.value.update(value => ({ ...value, ...PERFORMED, vatPurchaseKind: 'REVERSE_CHARGE' }));
        await settle(fixture);
        expect(isFormValid()).toBe(true);
        expect(getStatus(fixture)).toContain('Counts in the month of the invoice');

        FormTestingUtilities.click(root, 'Something else applies');
        await settle(fixture);
        expect(fixture.componentInstance.value().vatRecords).toMatchObject([
            { case: 'BUYER_INPUT_TAX', kind: 'REVERSE_CHARGE', rate: 19, net: 100, tax: 19 },
            { case: 'BUYER_VAT', kind: 'REVERSE_CHARGE', rate: 19, net: 100, tax: 19 }
        ]);
        const getSelected: () => string[] = () => [...root.querySelectorAll('[role="combobox"]')].map(select => select.textContent.trim());
        expect(getSelected()).toEqual(expect.arrayContaining([
            'Something bought whose VAT you owe yourself',
            'Something else whose VAT you owe, § 13b (2) UStG'
        ]));
        // import VAT has no rate and no amount before tax
        fixture.componentInstance.value.update(value => ({
            ...value,
            vatRecords: [{ case: 'BUYER_INPUT_TAX', kind: 'IMPORT_VAT', tax: 57, accountId: importVat, due: 'ENTRY' }]
        }));
        await settle(fixture);
        expect(FormTestingUtilities.findLabelledInput(root, 'Amount before VAT')).toBeUndefined();
        expect(FormTestingUtilities.findLabelledInput(root, 'VAT')?.value).toBe('57');
    });

    test('says nothing for an entry without VAT, and changes no line of a posted one', async () => {
        const fixture: ComponentFixture<HostComponent> = await render(entryOf([[rent, 100], [bank, -100]]));
        expect(getRoot(fixture).querySelector('ngx-journal-entry-vat-field')).toBeNull();
        fixture.componentInstance.value.set(entryOf([[bank, 1190], [revenue, -1190]], { postedOn: new Date(2026, 2, 10) }));
        await settle(fixture);
        expect(getButtons(fixture)).toEqual(['Something else applies']);
    });

    test('gives accounts that can\'t be loaded to the ErrorHandler', async () => {
        const handleError: ReturnType<typeof vi.fn> = vi.fn();
        TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError } }] });
        await render(entryOf(SALE), 500);
        expect(handleError).toHaveBeenCalled();
    });
});