import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { HttpTestingUtilities } from 'testing/http';
import { describe, expect, test } from 'vitest';

import { BOOKKEEPING_BASE_URL, POSTING_RULE_SET_2026, SETTINGS, toJson, VAT_PAYMENT_ACCOUNTS, VAT_PURCHASE_ACCOUNTS, VAT_SETTINGS, VAT_STATED_KINDS, VAT_UNCHARGED_KINDS } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryVatBooks } from './journal-entry-vat-books.model';
import { JournalEntryService } from './journal-entry.service';

function setup(): JournalEntryService {
    TestBed.configureTestingModule({
        providers: [JournalEntryService, provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    return TestBed.inject(JournalEntryService);
}

describe('JournalEntryService.resolveVatBooks', () => {
    test('loads all an entry is judged by in books with a VAT method, and nothing in others', async () => {
        const service: JournalEntryService = setup();
        const answers: Record<string, unknown> = {
            'posting-rule-sets': [POSTING_RULE_SET_2026],
            'vat-purchase-accounts': VAT_PURCHASE_ACCOUNTS,
            'vat-payment-accounts': VAT_PAYMENT_ACCOUNTS,
            'vat-uncharged-kinds': VAT_UNCHARGED_KINDS,
            'vat-stated-kinds': VAT_STATED_KINDS
        };

        const loading: Promise<JournalEntryVatBooks> = service.resolveVatBooks(VAT_SETTINGS);
        HttpTestingUtilities.flushAll(
            TestBed.inject(HttpTestingController),
            Object.fromEntries(Object.entries(answers).map(([path, body]) => [`GET ${BOOKKEEPING_BASE_URL}/${path}`, { status: 200, body: toJson(body) }]))
        );

        const books: JournalEntryVatBooks = await loading;
        expect(books.statedKinds).toEqual(VAT_STATED_KINDS);
        expect(books.unchargedKinds).toEqual(VAT_UNCHARGED_KINDS);
        expect(books.purchaseAccounts).toHaveLength(VAT_PURCHASE_ACCOUNTS.length);
        expect(books.paymentAccounts).toEqual(VAT_PAYMENT_ACCOUNTS);
        expect(books.ruleSets).toHaveLength(1);

        await expect(service.resolveVatBooks({ ...SETTINGS, vatMethods: [] })).resolves.toMatchObject({ methods: [], statedKinds: [], ruleSets: [] });
        TestBed.inject(HttpTestingController).verify();
    });
});
