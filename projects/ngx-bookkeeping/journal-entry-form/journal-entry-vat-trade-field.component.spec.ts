import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { describe, expect, test, vi } from 'vitest';
import { VatMethod } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, BOOKKEEPING_BASE_URL, toJson, VAT_ACCOUNT_IDS, VAT_ACCOUNTS, VAT_PAYMENT_ACCOUNTS, VAT_PURCHASE_ACCOUNTS, VAT_RULE_SET_2026 } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryLine } from './journal-entry-line.model';
import { JournalEntry } from './journal-entry.entity';

const { bank, rent, revenue, outputTax } = ACCOUNT_IDS;
const { assetSales } = VAT_ACCOUNT_IDS;
const OTHER_COST: string = 'other-cost';
const QUESTION: string = 'Does this payment hold VAT? (4210 Rent)';
const SALES_QUESTION: string = 'Is this payment for something you sold? (8820 Assets sold)';
const PAID_RENT: JournalEntryLine[] = [{ accountId: rent, debit: 100 }, { accountId: bank, credit: 100 }];
const SOLD_MACHINE: JournalEntryLine[] = [{ accountId: bank, debit: 595 }, { accountId: assetSales, credit: 595 }];

@Component({
    template: '<form><ngx-entity-form [entity]="entity" [(value)]="value" /></form>',
    imports: [EntityFormComponent]
})
class HostComponent {
    readonly entity: typeof JournalEntry = JournalEntry;

    readonly value: WritableSignal<Partial<JournalEntry>> = signal({
        currency: 'EUR',
        text: 'Rent',
        documentDate: new Date(2026, 2, 10),
        postingDate: new Date(2026, 2, 10),
        vatBooks: {
            methods: [{ method: VatMethod.INVOICED, validFrom: new Date('2026-01-01T00:00:00.000Z') }],
            ruleSets: [VAT_RULE_SET_2026],
            purchaseAccounts: VAT_PURCHASE_ACCOUNTS,
            unchargedKinds: [],
            statedKinds: [],
            paymentAccounts: {
                ...VAT_PAYMENT_ACCOUNTS,
                questions: VAT_PAYMENT_ACCOUNTS.questions.map(question => question.isOfSales ? question : { ...question, accountIds: [rent, OTHER_COST] })
            }
        },
        lines: PAID_RENT
    });
}

async function settle(fixture: ComponentFixture<HostComponent>): Promise<void> {
    await BookkeepingTestingUtilities.settle(fixture, { [`GET ${BOOKKEEPING_BASE_URL}/accounts`]: { status: 200, body: toJson(VAT_ACCOUNTS) } });
    await BookkeepingTestingUtilities.render(fixture);
}

async function render(values: Partial<JournalEntry> = {}, fields: number = 1): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.value.update(value => ({ ...value, ...values }));
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    // the code of the field loads only once it shows
    await vi.waitFor(async () => {
        await settle(fixture);
        expect(findFields(root)).toHaveLength(fields);
    });
    return [fixture, root];
}

function findFields(root: HTMLElement): Element[] {
    return [...root.querySelectorAll('ngx-journal-entry-vat-trade-field')];
}

function getSelect(root: HTMLElement): HTMLSelectElement {
    const select: HTMLSelectElement | null | undefined = findFields(root)[0]?.querySelector('select');
    if (select == undefined) {
        throw new Error('There is no question.');
    }
    return select;
}

function getText(root: HTMLElement): string {
    return BookkeepingTestingUtilities.getText(findFields(root)[0]);
}

function getStatus(root: HTMLElement): string {
    return BookkeepingTestingUtilities.getText(findFields(root)[0]?.querySelector('[role="status"]'));
}

describe('JournalEntryVatTradeFieldComponent', () => {
    test('needs an answer, and takes that no VAT applies', async () => {
        const [fixture, root] = await render();
        expect(root.querySelector('ngx-journal-entry-vat-field')).toBeNull();
        expect(getSelect(root).checkValidity()).toBe(false);

        await BookkeepingTestingUtilities.select(fixture, root, QUESTION, 'No VAT applies');
        expect(fixture.componentInstance.value().vatOfPurchase).toBe('NONE');
        expect(getSelect(root).checkValidity()).toBe(true);
        expect(getStatus(root)).toBe('');
        expect(getText(root)).toContain('an insurance, a rent without VAT');
    });

    test.each<[string, Partial<JournalEntry>, string]>([
        ['a new entry', {}, 'Record the invoice as an expense instead, or add the lines of its VAT.'],
        ['a posted entry', { postedOn: new Date(2026, 2, 12) }, 'Reverse this entry and record the invoice as an expense.']
    ])('says what to do instead of %s for an invoice with VAT, and keeps it from being saved', async (_, values, message) => {
        const [fixture, root] = await render(values);
        await BookkeepingTestingUtilities.select(fixture, root, QUESTION, 'Its invoice states VAT');
        expect(getStatus(root)).toContain('Record it as an expense, which deducts the VAT');
        expect(getSelect(root).checkValidity()).toBe(false);
        expect(getSelect(root).validationMessage).toBe(message);
    });

    test.each<[string, Partial<JournalEntry>, string]>([
        ['a new entry', {}, 'Add a line with its VAT to the entry, so that the amount on the account is the one before tax.'],
        ['a posted entry', { postedOn: new Date(2026, 2, 12) }, 'Reverse this entry and post it again with a line for its VAT.']
    ])('says how %s books something sold with VAT, and keeps it from being saved until then', async (_, values, status) => {
        const [fixture, root] = await render({ ...values, lines: SOLD_MACHINE });
        await BookkeepingTestingUtilities.select(fixture, root, SALES_QUESTION, 'Yes, something with VAT');
        expect(fixture.componentInstance.value().vatOfSale).toBe('SOLD');
        expect(getStatus(root)).toContain(status);
        expect(getSelect(root).checkValidity()).toBe(false);
        expect(getSelect(root).validationMessage).toBe('The entry doesn\'t book the VAT of the sale.');
    });

    test('takes that something sold is exempt, and is gone once a line has its VAT', async () => {
        const [fixture, root] = await render({ lines: SOLD_MACHINE });
        await BookkeepingTestingUtilities.select(fixture, root, SALES_QUESTION, 'Yes, something exempt from VAT');
        expect(getSelect(root).checkValidity()).toBe(true);
        expect(getStatus(root)).toBe('');

        // 595.00 / 1.19 = 500.00
        const lines: JournalEntryLine[] = [{ accountId: bank, debit: 595 }, { accountId: assetSales, credit: 500 }, { accountId: outputTax, credit: 95 }];
        fixture.componentInstance.value.update(value => ({ ...value, lines }));
        await settle(fixture);
        expect(findFields(root)).toEqual([]);
    });

    test('asks for both sides of an entry that sells something and buys something', async () => {
        const [fixture, root] = await render({
            lines: [{ accountId: bank, debit: 590 }, { accountId: rent, debit: 10 }, { accountId: assetSales, credit: 600 }]
        });
        // the fee is only one of something sold
        await BookkeepingTestingUtilities.select(fixture, root, SALES_QUESTION, 'Yes, something exempt from VAT');
        await settle(fixture);
        await BookkeepingTestingUtilities.select(fixture, root, QUESTION, 'No VAT applies');
        expect(fixture.componentInstance.value()).toMatchObject({ vatOfSale: 'SOLD_EXEMPT', vatOfPurchase: 'NONE' });
        await BookkeepingTestingUtilities.select(fixture, root, SALES_QUESTION, 'No, nothing was sold');
        await settle(fixture);
        expect(findFields(root)).toHaveLength(1);
    });

    test('forgets the answer once something else was bought, and keeps it while only the amount changes', async () => {
        const [fixture, root] = await render();
        await BookkeepingTestingUtilities.select(fixture, root, QUESTION, 'No VAT applies');
        const change: (lines: JournalEntryLine[]) => Promise<void> = async lines => {
            fixture.componentInstance.value.update(value => ({ ...value, lines }));
            await settle(fixture);
        };
        await change([{ accountId: rent, debit: 120 }, { accountId: bank, credit: 120 }]);
        expect(fixture.componentInstance.value().vatOfPurchase).toBe('NONE');
        // the VAT of a sale beside it changes nothing about it
        await change([{ accountId: rent, debit: 10 }, { accountId: bank, debit: 109 }, { accountId: revenue, credit: 100 }, { accountId: outputTax, credit: 19 }]);
        expect(fixture.componentInstance.value().vatOfPurchase).toBe('NONE');
        await change([{ accountId: OTHER_COST, debit: 120 }, { accountId: bank, credit: 120 }]);
        expect(fixture.componentInstance.value().vatOfPurchase).toBeUndefined();

        // also when nothing was bought in between. An account that isn't loaded is asked about without its name
        await BookkeepingTestingUtilities.select(fixture, root, 'Does this payment hold VAT?', 'No VAT applies');
        await change([{ accountId: OTHER_COST, credit: 120 }, { accountId: bank, debit: 120 }]);
        expect(findFields(root)).toEqual([]);
        await change(PAID_RENT);
        expect(fixture.componentInstance.value().vatOfPurchase).toBeUndefined();
    });
});
