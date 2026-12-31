import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';

import { BookkeepingConfig } from './bookkeeping-config.model';
import { BOOKKEEPING_CONFIG, provideBookkeepingConfig } from './bookkeeping-config.provider';

describe('provideBookkeepingConfig', () => {
    test('has defaults for everything but the baseUrl, and lets no one reopen a fiscal year', () => {
        const config: BookkeepingConfig = TestBed.inject(BOOKKEEPING_CONFIG);

        expect(config.baseUrl).toBeUndefined();
        expect(config.canReopen).toBe(false);
        expect([config.pageSize, config.headingLevel]).toEqual([20, 2]);
        expect([config.paths.fiscalYears, config.paths.reopening, config.paths.balanceSheet]).toEqual(['fiscal-years', 'reopening', 'reports/balance-sheet']);
        expect([config.labels.common.fiscalYear, config.labels.fiscalYears.reopen]).toEqual(['Fiscal year', 'Reopen fiscal year']);
        expect(config.closeConfirmDialogData.confirmButtonLabel).toBe('Close fiscal year');
    });

    test('changes only what it is given, and keeps the defaults of the rest', () => {
        TestBed.configureTestingModule({
            providers: [
                provideBookkeepingConfig({
                    baseUrl: '/api/bookkeeping',
                    canReopen: true,
                    paths: { entries: 'buchungen' },
                    labels: { journal: { reverse: 'Stornieren' } },
                    closeConfirmDialogData: { title: 'Abschließen?' }
                })
            ]
        });

        const config: BookkeepingConfig = TestBed.inject(BOOKKEEPING_CONFIG);

        expect([config.baseUrl, config.canReopen, config.pageSize]).toEqual(['/api/bookkeeping', true, 20]);
        expect([config.paths.entries, config.paths.accounts]).toEqual(['buchungen', 'accounts']);
        expect([config.labels.journal.reverse, config.labels.journal.reversal]).toEqual(['Stornieren', 'Reversal']);
        expect(config.labels.ledger.openingBalance).toBe('Opening balance');
        expect([config.closeConfirmDialogData.title, config.closeConfirmDialogData.confirmButtonLabel]).toEqual(['Abschließen?', 'Close fiscal year']);
        expect(config.postProposalConfirmDialogData.title).toBe('Post this entry?');
    });

    test('takes what it leaves out from the parent injector, and merges paths, labels and dialogs part by part', () => {
        TestBed.configureTestingModule({
            providers: [
                provideBookkeepingConfig({
                    baseUrl: '/api/bookkeeping',
                    canReopen: true,
                    paths: { entries: 'buchungen' },
                    labels: { fiscalYears: { reopen: 'Wieder öffnen' } },
                    postProposalConfirmDialogData: { title: 'Buchen?' }
                })
            ]
        });
        const child: Injector = Injector.create({
            providers: [
                provideBookkeepingConfig({
                    pageSize: 50,
                    paths: { accounts: 'konten' },
                    labels: { fiscalYears: { close: 'Abschließen' } },
                    postProposalConfirmDialogData: { confirmButtonLabel: 'Buchen' }
                })
            ],
            parent: TestBed.inject(Injector)
        });

        const config: BookkeepingConfig = child.get(BOOKKEEPING_CONFIG);

        expect([config.baseUrl, config.canReopen, config.pageSize]).toEqual(['/api/bookkeeping', true, 50]);
        expect([config.paths.entries, config.paths.accounts, config.paths.closing]).toEqual(['buchungen', 'konten', 'closing']);
        expect([config.labels.fiscalYears.reopen, config.labels.fiscalYears.close, config.labels.annualStatement.finish])
            .toEqual(['Wieder öffnen', 'Abschließen', 'Finish']);
        expect([config.postProposalConfirmDialogData.title, config.postProposalConfirmDialogData.confirmButtonLabel])
            .toEqual(['Buchen?', 'Buchen']);
        // the parent keeps its own
        const parent: BookkeepingConfig = TestBed.inject(BOOKKEEPING_CONFIG);
        expect([parent.pageSize, parent.paths.accounts, parent.labels.fiscalYears.close]).toEqual([20, 'accounts', 'Close fiscal year']);
    });

    test('keeps the baseUrl of the parent when a child changes something else', () => {
        TestBed.configureTestingModule({ providers: [provideBookkeepingConfig({ baseUrl: '/api/bookkeeping' })] });
        const child: Injector = Injector.create({
            providers: [provideBookkeepingConfig({ baseUrl: undefined, canReopen: true })],
            parent: TestBed.inject(Injector)
        });

        expect(child.get(BOOKKEEPING_CONFIG).baseUrl).toBe('/api/bookkeeping');
    });
});