import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FiscalYearClosingResultModel, FiscalYearModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, BOOKKEEPING_BASE_URL, FISCAL_YEAR_2026, FISCAL_YEAR_IDS, FISCAL_YEARS, INVOICE_REVERSAL, LEGAL_RESERVE_PROPOSAL, toJson } from '../fixtures/bookkeeping.fixtures';
import { FiscalYearsComponent } from './fiscal-years.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-fiscal-years />',
    imports: [FiscalYearsComponent]
})
class HostComponent {}

const PROPOSALS_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/closing-proposals`;

const FISCAL_YEAR_2027: FiscalYearModel = {
    ...FISCAL_YEAR_2026,
    id: '2f8e6d5c-4b32-4031-8c7b-9e5f4d2c8b63',
    start: new Date('2027-01-01T00:00:00.000Z'),
    end: new Date('2027-12-31T00:00:00.000Z'),
    lastSequence: 1
};

function getAnswers(fiscalYears: FiscalYearModel[] = FISCAL_YEARS, proposals: unknown[] = [LEGAL_RESERVE_PROPOSAL]): Record<string, FakeAnswer> {
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 200, body: toJson(fiscalYears) },
        [PROPOSALS_PATH]: { status: 200, body: toJson(proposals) },
        [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_2027.id}/closing-proposals`]: { status: 200, body: [] }
    };
}

async function render(fiscalYears?: FiscalYearModel[]): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await BookkeepingTestingUtilities.settle(fixture, getAnswers(fiscalYears));
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getSection(root: HTMLElement, selector: string): HTMLElement {
    const section: HTMLElement | null = root.querySelector(selector);
    if (section == undefined) {
        throw new Error(`There is no ${selector}.`);
    }
    return section;
}

// answers the question of a dialog the view asked.
async function answer(fixture: ComponentFixture<HostComponent>, button: string): Promise<void> {
    const dialog: HTMLDialogElement = await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (opened == undefined) {
            throw new Error('No question was asked.');
        }
        return opened;
    });
    FormTestingUtilities.click(dialog, button);
    await BookkeepingTestingUtilities.render(fixture);
}

describe('FiscalYearsComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, conformances: { 'ug-legal-reserve': 'Legal reserve of a UG' } })
            ]
        });
    });

    afterEach(() => {
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('lists the fiscal years, the latest first, and shows the one opened from the table', async () => {
        const [fixture, root] = await render();

        expect([...root.querySelectorAll('ui-local-table tbody tr')].map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            // each value after its column, which a phone shows as a card of the row
            'Fiscal year 2026 Start 01/01/2026 End 12/31/2026 Status Open',
            'Fiscal year 2025 Start 01/01/2025 End 12/31/2025 Status Closed on 02/15/2026'
        ]);
        expect(root.querySelector('h2.text-headline, ui-heading.text-headline')?.textContent.trim()).toBe('Fiscal year 2026');

        FormTestingUtilities.click(root.querySelector('ui-local-table') ?? root, '2025');
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        const heading: HTMLElement = getSection(root, 'ui-heading.text-headline');
        expect(heading.textContent.trim()).toBe('Fiscal year 2025');
        expect(document.activeElement).toBe(heading);
        // a closed fiscal year shows what it was closed with, and can't be changed
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ngx-fiscal-year-details ui-data-list'))).toBe(
            'Average number of employees 1 Note below the balance sheet Haftungsverhältnisse nach § 268 Abs. 7 HGB bestehen nicht. '
            + 'Before this fiscal year Founded in this fiscal year'
        );
        expect(root.querySelector('ngx-fiscal-year-details form')).toBeNull();
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ngx-fiscal-year-closing'))).toContain('The fiscal year was closed on 02/15/2026.');
    });

    test('saves what the statements of an open fiscal year need, and for the first of the books what the company was before', async () => {
        const [fixture, root] = await render([FISCAL_YEAR_2026]);
        const details: HTMLElement = getSection(root, 'ngx-fiscal-year-details');

        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(details, 'averageEmployees'), '2.5');
        await BookkeepingTestingUtilities.select(fixture, details, 'Before this fiscal year', 'Existed before as a small corporation');
        FormTestingUtilities.click(details, 'Save');
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'PATCH', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}` });
        // eslint-disable-next-line unicorn/no-null -- the api takes null for a value the fiscal year doesn't have
        expect(request.request.body).toEqual({ averageEmployees: 2.5, balanceSheetNote: null, founded: false, previousSizeClass: 'SMALL' });
        request.flush(toJson({ ...FISCAL_YEAR_2026, averageEmployees: 2.5, founded: false, previousSizeClass: 'SMALL' }));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers([FISCAL_YEAR_2026]));

        expect(details.querySelector('p[role="status"]')?.textContent.trim()).toBe('The fiscal year was saved.');
    });

    test('posts a proposed entry after confirming it, and proposes it no more', async () => {
        const [fixture, root] = await render();
        const closing: HTMLElement = getSection(root, 'ngx-fiscal-year-closing');
        expect(BookkeepingTestingUtilities.getText(closing.querySelector('ngx-closing-proposal'))).toBe(
            'Allocation to the legal reserve § 5a (3) GmbHG Proposed by Legal reserve of a UG · 12/31/2026 Post '
            + 'Account Debit Credit 2496 Allocation to the legal reserve €250.00 2930 Legal reserve €250.00'
        );

        closing.querySelector<HTMLButtonElement>('button[aria-label="Post &quot;Allocation to the legal reserve § 5a (3) GmbHG&quot;"], ngx-closing-proposal button')
            ?.click();
        await answer(fixture, 'Post');
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries` });
        expect(toJson(request.request.body)).toEqual(toJson(LEGAL_RESERVE_PROPOSAL.entry));
        request.flush(toJson(INVOICE_REVERSAL));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(FISCAL_YEARS, []));

        expect(closing.querySelector('p[role="status"]')?.textContent.trim()).toBe('The proposed entry was posted as entry 5.');
        expect(BookkeepingTestingUtilities.getText(closing)).toContain('No entry is proposed before closing.');
    });

    test('closes the fiscal year into the result account after confirming it, and shows the next one in the table', async () => {
        const [fixture, root] = await render();
        const closing: HTMLElement = getSection(root, 'ngx-fiscal-year-closing');

        await BookkeepingTestingUtilities.select(fixture, closing, 'Result account', '2970 Profit carried forward');
        FormTestingUtilities.click(closing, 'Close fiscal year');
        await answer(fixture, 'Close fiscal year');
        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/closing` });
        expect(request.request.body).toEqual({ resultAccountId: ACCOUNT_IDS.carriedForward });
        const result: FiscalYearClosingResultModel = {
            fiscalYear: { ...FISCAL_YEAR_2026, closedAt: new Date('2027-02-01T10:00:00.000Z') },
            nextFiscalYear: FISCAL_YEAR_2027,
            closingEntry: INVOICE_REVERSAL,
            openingEntry: INVOICE_REVERSAL
        };
        request.flush(toJson(result));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(closing.querySelector('p[role="status"]')?.textContent.trim())
            .toBe('The fiscal year 2026 was closed, and the fiscal year 2027 opened with its balances.');
        expect([...root.querySelectorAll('ui-local-table tbody tr')].map(row => BookkeepingTestingUtilities.getText(row).split(' Start')[0]))
            .toEqual(['Fiscal year 2027', 'Fiscal year 2026', 'Fiscal year 2025']);
        expect(closing.querySelector('form')).toBeNull();
    });

    test('adds the fiscal year after the last, and shows it', async () => {
        const [fixture, root] = await render();
        const add: HTMLElement = getSection(root, 'section');
        expect(BookkeepingTestingUtilities.getText(add)).toContain('It starts on 01/01/2027, the day after the last fiscal year.');
        // the empty end says the day the api ends the year on, and holds no example date that reads as one
        expect(BookkeepingTestingUtilities.getText(add)).toContain('It ends on 12/31/2027, a year after its start, when empty');
        expect(FormTestingUtilities.findInput(add, 'end')?.placeholder).toBe('MM/DD/YYYY');

        FormTestingUtilities.click(add, 'Add a fiscal year');
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/fiscal-years` });
        expect(request.request.body).toEqual({});
        request.flush(toJson(FISCAL_YEAR_2027));
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(add.querySelector('p[role="status"]')?.textContent.trim()).toBe('The fiscal year 2027 was added.');
        expect(getSection(root, 'ui-heading.text-headline').textContent.trim()).toBe('Fiscal year 2027');
    });

    test('downloads the export for a tax audit without the documents, under the name the api gives it', async () => {
        // jsdom has no object urls, which saving a file in the browser takes, and doesn't follow links.
        const createObjectUrl: ReturnType<typeof vi.fn> = vi.fn(() => 'blob:export');
        vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: createObjectUrl, revokeObjectURL: vi.fn() }));
        const saved: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function(this: HTMLAnchorElement) {
            saved.push(this.download);
        });
        const [fixture, root] = await render();
        const exportSection: HTMLElement = getSection(root, 'ngx-fiscal-year-export');

        exportSection.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        FormTestingUtilities.click(exportSection, 'Download the export');
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController)
            .expectOne(({ url }) => url === `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/export`);
        expect(request.request.params.toString()).toBe('documents=false');
        request.flush(new Blob(['PK']), { headers: new HttpHeaders({ 'content-disposition': 'attachment; filename="tax-audit-2026.zip"' }) });
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());

        expect(saved).toEqual(['tax-audit-2026.zip']);
        expect(createObjectUrl).toHaveBeenCalledOnce();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });
});
