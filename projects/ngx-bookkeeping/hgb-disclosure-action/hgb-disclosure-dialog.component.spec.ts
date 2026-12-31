import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AnnualStatementObligationDialogData, BookkeepingFile, BookkeepingFileUtilities, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BookkeepingObligationAction, BookkeepingObligationModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, FISCAL_YEAR_2025, FISCAL_YEAR_IDS } from '../fixtures/bookkeeping.fixtures';
import { HgbDisclosureDialogComponent } from './hgb-disclosure-dialog.component';

const OBLIGATION_URL: string = `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}/obligations/hgb-corporation/disclosure`;

const DEPOSIT: BookkeepingObligationModel = {
    conformance: 'hgb-corporation',
    name: 'disclosure',
    description: 'Deposit the balance sheet of the fiscal year with the company register, § 326 (2) HGB.',
    dueOn: '2026-12-31T00:00:00.000Z',
    // eslint-disable-next-line unicorn/no-null -- the api answers null for a value it has none of
    fulfilledAt: null,
    manual: true,
    documentForms: ['deposit'],
    // eslint-disable-next-line unicorn/no-null -- the api answers null for a value it has none of
    documentIssuedAt: null,
    grantedActions: [BookkeepingObligationAction.FULFILL]
};

describe('HgbDisclosureDialogComponent', () => {
    let saved: BookkeepingFile[];

    beforeEach(() => {
        saved = [];
        // a browser saves the file, which jsdom can't
        vi.spyOn(BookkeepingFileUtilities, 'save').mockImplementation(file => saved.push(file));
    });

    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
        vi.restoreAllMocks();
    });

    async function render(obligation: BookkeepingObligationModel): Promise<[ComponentFixture<HgbDisclosureDialogComponent>, HTMLElement]> {
        const data: AnnualStatementObligationDialogData = { fiscalYear: FISCAL_YEAR_2025, obligation };
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
                { provide: DIALOG_DATA, useValue: data },
                { provide: DialogRef, useValue: { close: vi.fn() } }
            ]
        });
        const fixture: ComponentFixture<HgbDisclosureDialogComponent> = TestBed.createComponent(HgbDisclosureDialogComponent);
        await BookkeepingTestingUtilities.render(fixture);
        return [fixture, fixture.nativeElement as HTMLElement];
    }

    function getButton(root: HTMLElement, text: string): HTMLButtonElement | undefined {
        return [...root.querySelectorAll('button')].find(button => button.textContent.trim() === text);
    }

    function expectDocument(): TestRequest {
        return TestBed.inject(HttpTestingController).expectOne(request => request.url === `${OBLIGATION_URL}/document`);
    }

    test('downloads the deposit, which unlocks marking the disclosure as done, and marks it', async () => {
        const [fixture, root] = await render(DEPOSIT);

        expect([...root.querySelectorAll('li h3')].map(heading => heading.textContent.trim())).toEqual([
            'Download the balance sheet to deposit',
            'Upload it to the Publikations-Plattform',
            'Mark as done once the order is placed'
        ]);
        expect(BookkeepingTestingUtilities.getText(root)).toContain('Download the deposit first.');
        expect(getButton(root, 'Mark as done')?.disabled).toBe(true);

        FormTestingUtilities.click(root, 'Download deposit');
        const download: TestRequest = expectDocument();
        expect(download.request.params.get('form')).toBe('deposit');
        download.flush(new Blob(['<xml/>']), { headers: { 'content-disposition': 'attachment; filename="bilanz-2025-12-31.xml"' } });
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        expect(saved.map(file => file.name)).toEqual(['bilanz-2025-12-31.xml']);
        expect(BookkeepingTestingUtilities.getText(root)).toContain('Last downloaded on');
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain('Download the deposit first.');
        expect(getButton(root, 'Mark as done')?.disabled).toBe(false);

        FormTestingUtilities.click(root, 'Mark as done');
        const fulfillment: TestRequest = TestBed.inject(HttpTestingController).expectOne(`${OBLIGATION_URL}/fulfillment`);
        expect(fulfillment.request.method).toBe('PUT');
        fulfillment.flush({ ...DEPOSIT, documentIssuedAt: '2026-03-01T10:00:00.000Z', fulfilledAt: '2026-03-02T00:00:00.000Z' });
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        expect(BookkeepingTestingUtilities.getText(root)).toContain('It was marked as done.');
        expect(getButton(root, 'Undo')).toBeDefined();
    });

    test('hands on why the api refused the deposit, like before the adoption is recorded', async () => {
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        const [fixture, root] = await render(DEPOSIT);
        const message: string = 'The deposit of the balance sheet needs the adoption of the annual accounts recorded first.';

        FormTestingUtilities.click(root, 'Download deposit');
        expectDocument().flush(
            new Blob([JSON.stringify({ status: 409, name: 'ConflictError', message, paragraphs: [message] })]),
            { status: 409, statusText: 'Conflict' }
        );
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        expect(errors).toEqual([expect.objectContaining({ status: 409 })]);
        expect(saved).toEqual([]);
        expect(getButton(root, 'Mark as done')?.disabled).toBe(true);
    });

    test('links a company that doesn\'t deposit to the Publikations-Plattform, and marks the disclosure right away', async () => {
        const [, root] = await render({ ...DEPOSIT, documentForms: undefined, documentIssuedAt: undefined });

        expect(root.querySelectorAll('li')).toHaveLength(2);
        expect(getButton(root, 'Download deposit')).toBeUndefined();
        const link: HTMLAnchorElement | null = root.querySelector('a');
        expect([link?.href, link?.target]).toEqual(['https://www.publikations-plattform.de/', '_blank']);
        expect(getButton(root, 'Mark as done')?.disabled).toBe(false);
    });

    test('offers neither the download nor marking to a user the api doesn\'t grant fulfill', async () => {
        const [, root] = await render({ ...DEPOSIT, grantedActions: [] });

        expect(getButton(root, 'Download deposit')).toBeUndefined();
        expect(getButton(root, 'Mark as done')).toBeUndefined();
        expect(BookkeepingTestingUtilities.getText(root)).toContain('You may not download the deposit or mark the disclosure as done.');
    });
});