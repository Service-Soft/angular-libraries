import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AnnualStatementObligationDialogData, BookkeepingDayUtilities, BookkeepingFile, BookkeepingFileUtilities, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { BookkeepingObligationAction, BookkeepingObligationModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, FISCAL_YEAR_2025, FISCAL_YEAR_IDS, KSTG_ASSESSMENT_FORM } from '../fixtures/bookkeeping.fixtures';
import { ObligationAssessmentDialogComponent } from './obligation-assessment-dialog.component';

const ASSESSMENTS_URL: string = `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}/obligations/kstg/tax-return/assessments`;

const DOCUMENTS_URL: string = `${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2025}/obligations/kstg/tax-return/assessment-documents`;

const DOCUMENT_ID: string = '7a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d';

const TAX_RETURN: BookkeepingObligationModel = {
    conformance: 'kstg',
    name: 'tax-return',
    description: 'File the corporate income tax return of the fiscal year with the tax office, § 31 KStG and § 149 AO.',
    dueOn: '2026-07-31T00:00:00.000Z',
    fulfilledAt: '2026-05-04T00:00:00.000Z',
    manual: true,
    fillIn: true,
    assessment: KSTG_ASSESSMENT_FORM,
    assessments: [],
    grantedActions: [BookkeepingObligationAction.FULFILL, BookkeepingObligationAction.ASSESS]
};

describe('ObligationAssessmentDialogComponent', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
        vi.restoreAllMocks();
    });

    async function render(obligation: BookkeepingObligationModel = TAX_RETURN): Promise<[ComponentFixture<ObligationAssessmentDialogComponent>, HTMLElement]> {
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
        const fixture: ComponentFixture<ObligationAssessmentDialogComponent> = TestBed.createComponent(ObligationAssessmentDialogComponent);
        const root: HTMLElement = fixture.nativeElement as HTMLElement;
        // the fields of the form of the api load on their own
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.render(fixture);
            if (FormTestingUtilities.findLabelledInput(root, 'Solidarity surcharge assessed') == undefined) {
                throw new Error('The form didn\'t load.');
            }
        });
        return [fixture, root];
    }

    async function enter(fixture: ComponentFixture<unknown>, root: HTMLElement, corporateTax: string, solidaritySurcharge: string): Promise<void> {
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(root, 'Corporate income tax assessed'), corporateTax);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(root, 'Solidarity surcharge assessed'), solidaritySurcharge);
    }

    test('records a notice of today with what it assesses, in the form of the api, and lists it', async () => {
        const [fixture, root] = await render();
        expect(BookkeepingTestingUtilities.getText(root)).toContain('No notice has changed the books yet.');
        // the api keeps no documents of the notices
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain('Documents of the notices');

        await enter(fixture, root, '1650', '90.75');
        FormTestingUtilities.click(root, 'Record');
        await BookkeepingTestingUtilities.render(fixture);

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: ASSESSMENTS_URL });
        // the day of the date input, at midnight UTC as the api takes days
        expect(request.request.body).toEqual({
            assessedOn: BookkeepingDayUtilities.resolveToday(),
            values: { corporateTax: 1650, solidaritySurcharge: 90.75 }
        });
        request.flush({ ...TAX_RETURN, assessments: [{ assessedOn: '2026-06-01T00:00:00.000Z', number: 1, assesses: [], entryId: '4f1d2c3b-5a69-4e70-8b1c-2d3e4f5a6b7c' }] });
        await BookkeepingTestingUtilities.render(fixture);

        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('The notice was recorded.');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('li'))).toBe('Notice of 06/01/2026');
        // emptied for a corrected notice
        expect(FormTestingUtilities.findLabelledInput(root, 'Corporate income tax assessed')?.value).toBe('');
    });

    test('deletes a notice that posted nothing, and offers no deleting of one that posted an entry', async () => {
        onTestFinished(DialogTestingUtilities.addModalDialogs());
        const [fixture, root] = await render({
            ...TAX_RETURN,
            assessments: [
                { assessedOn: '2026-06-01T00:00:00.000Z', number: 1, assesses: [], entryId: '4f1d2c3b-5a69-4e70-8b1c-2d3e4f5a6b7c' },
                { assessedOn: '2026-09-02T00:00:00.000Z', number: 1, assesses: ['Berlin'], entryId: '5a2e3d4c-6b7a-4f81-9c2d-3e4f5a6b7c8d' },
                { assessedOn: '2026-09-02T00:00:00.000Z', number: 2, assesses: ['Potsdam', 'Teltow'], entryId: null }
            ]
        });
        expect(() => FormTestingUtilities.click(root, 'Delete the notice of 06/01/2026')).toThrow();
        // those of one day are told by what they assess
        expect(() => FormTestingUtilities.click(root, 'Delete the notice of 09/02/2026 (Berlin)')).toThrow();

        FormTestingUtilities.click(root, 'Delete the notice of 09/02/2026 (Potsdam, Teltow)');
        // after the user confirmed it
        const question: HTMLDialogElement = await vi.waitFor(() => {
            TestBed.tick();
            const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
            if (dialog == undefined) {
                throw new Error('No dialog opened.');
            }
            return dialog;
        });
        expect(BookkeepingTestingUtilities.getText(question)).toContain('Delete this notice?');
        FormTestingUtilities.click(question, 'Delete');
        await vi.waitFor(() => TestBed.inject(HttpTestingController)
            .expectOne({ method: 'DELETE', url: `${ASSESSMENTS_URL}/2026-09-02?number=2` })
            .flush({ ...TAX_RETURN, assessments: [{ assessedOn: '2026-06-01T00:00:00.000Z', number: 1, assesses: [], entryId: '4f1d2c3b-5a69-4e70-8b1c-2d3e4f5a6b7c' }] }));
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.render(fixture);
            expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('The notice was deleted.');
        });
        // the button is gone, so the focus goes to the notices
        expect(document.activeElement?.textContent.trim()).toBe('Notices recorded');

        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('The notice was deleted.');
        expect([...root.querySelectorAll('li')].map(li => BookkeepingTestingUtilities.getText(li))).toEqual(['Notice of 06/01/2026']);
    });

    test('hands on why the api refused a notice', async () => {
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        const [fixture, root] = await render();
        const message: string = 'The assessedOn of a notice for a fiscal year needs to be after its end, 2025-12-31.';

        await enter(fixture, root, '1650', '90.75');
        FormTestingUtilities.click(root, 'Record');
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'POST', url: ASSESSMENTS_URL })
            .flush({ status: 400, name: 'BadRequestError', message, paragraphs: [message] }, { status: 400, statusText: 'Bad Request' });
        await BookkeepingTestingUtilities.render(fixture);

        expect(errors).toEqual([expect.objectContaining({ status: 400, error: { status: 400, name: 'BadRequestError', message, paragraphs: [message] } })]);
        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('');
    });

    test('uploads the document of the notice of the day, lists it and downloads it, while the api keeps them', async () => {
        const saved: BookkeepingFile[] = [];
        // a browser saves the file, which jsdom can't
        vi.spyOn(BookkeepingFileUtilities, 'save').mockImplementation(file => saved.push(file));
        const [fixture, root] = await render({ ...TAX_RETURN, assessmentDocuments: [] });
        expect(BookkeepingTestingUtilities.getText(root)).toContain('No document has been uploaded yet.');

        const scan: File = new File(['%PDF-1.4'], 'kst-bescheid-2025.pdf', { type: 'application/pdf' });
        await BookkeepingTestingUtilities.chooseFile(fixture, root, scan);
        FormTestingUtilities.click(root, 'Upload');
        await BookkeepingTestingUtilities.render(fixture);

        const upload: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: DOCUMENTS_URL });
        const body: unknown = upload.request.body;
        expect(body instanceof FormData ? [body.get('file'), body.get('assessedOn')] : undefined).toEqual([scan, BookkeepingDayUtilities.resolveToday().toISOString()]);
        upload.flush({
            ...TAX_RETURN,
            assessmentDocuments: [
                {
                    id: DOCUMENT_ID,
                    assessedOn: '2026-06-01T00:00:00.000Z',
                    name: 'kst-bescheid-2025.pdf',
                    mimeType: 'application/pdf',
                    uploadedAt: '2026-06-03T09:12:00.000Z'
                }
            ]
        });
        await BookkeepingTestingUtilities.render(fixture);
        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('The document was uploaded.');

        FormTestingUtilities.click(root, 'kst-bescheid-2025.pdf, notice of 06/01/2026');
        await BookkeepingTestingUtilities.render(fixture);
        TestBed.inject(HttpTestingController)
            .expectOne({ method: 'GET', url: `${BOOKKEEPING_BASE_URL}/assessment-documents/${DOCUMENT_ID}/file` })
            .flush(new Blob(['%PDF-1.4']));
        await vi.waitFor(() => expect(saved.map(file => file.name)).toEqual(['kst-bescheid-2025.pdf']));
    });
});