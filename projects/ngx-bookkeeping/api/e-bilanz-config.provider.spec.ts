import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { BookkeepingConfig } from './bookkeeping-config.model';
import { BOOKKEEPING_CONFIG, provideBookkeepingConfig } from './bookkeeping-config.provider';
import { EBilanzConfig } from './e-bilanz-config.model';
import { E_BILANZ_CONFIG, provideEBilanzConfig } from './e-bilanz-config.provider';

describe('provideEBilanzConfig', () => {
    test('is a config of its own: the one of the books has no E-Bilanz in it', () => {
        TestBed.configureTestingModule({ providers: [provideBookkeepingConfig({ baseUrl: '/api/bookkeeping' })] });

        const books: BookkeepingConfig = TestBed.inject(BOOKKEEPING_CONFIG);

        expect(Object.keys(books).filter(key => key.toLowerCase().includes('bilanz'))).toEqual([]);
        expect(Object.keys(books.labels)).toEqual([
            'common',
            'journal',
            'entryForm',
            'ledger',
            'trialBalance',
            'statements',
            'fiscalYears',
            'annualStatement',
            'obligations',
            'expenses',
            'fixedAssets',
            'hgbDisclosure',
            'fillIn',
            'assessment',
            'warnings',
            'overview',
            'vat',
            'vatInvoiceCorrection',
            'inputTaxObjects'
        ]);
        expect(TestBed.inject(E_BILANZ_CONFIG).baseUrl).toBeUndefined();
    });

    test('takes what it leaves out from the parent injector, and merges the labels part by part', () => {
        TestBed.configureTestingModule({
            providers: [provideEBilanzConfig({ baseUrl: '/api/e-bilanz', labels: { filing: { testTransmission: 'Probe senden' } } })]
        });
        const child: Injector = Injector.create({
            providers: [provideEBilanzConfig({ canTransmit: true, paths: { preview: 'vorschau' }, labels: { records: { records: 'Belege' } } })],
            parent: TestBed.inject(Injector)
        });

        const config: EBilanzConfig = child.get(E_BILANZ_CONFIG);

        expect([config.baseUrl, config.canTransmit, config.canPrepare, config.canManage]).toEqual(['/api/e-bilanz', true, false, false]);
        expect([config.paths.preview, config.paths.preparation]).toEqual(['vorschau', 'preparation']);
        expect([config.labels.filing.testTransmission, config.labels.filing.transmission]).toEqual(['Probe senden', 'Send to the tax administration']);
        expect([config.labels.records.records, config.labels.records.noRecords]).toEqual(['Belege', 'Nothing was prepared or filed yet.']);
        expect(config.labels.common.detailsStep).toBe('Details');
        // the parent keeps its own
        expect(TestBed.inject(E_BILANZ_CONFIG).labels.records.records).toBe('Records');
    });
});