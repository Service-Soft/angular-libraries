import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { VatInvoiceCorrectionPreviewModel, VatQuestionModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, BOOKKEEPING_BASE_URL, CORRECTED_INVOICE, ENTRIES, ENTRY_IDS, INVOICE_CORRECTION_ABROAD, INVOICE_CORRECTION_ON_TOP, INVOICE_CORRECTION_PREVIEW, INVOICE_CORRECTION_WITHOUT_VAT, POSTING_RULE_SET_2026, SMALL_BUSINESS_VAT, toJson, VAT_PAYMENT_ACCOUNTS, VAT_PURCHASE_ACCOUNTS, VAT_SETTINGS, VAT_STATEMENT_QUESTIONS } from '../fixtures/bookkeeping.fixtures';
import { VatQuestionsComponent } from './vat-questions.component';

const CORRECT: string = 'Correct the invoice';
const EXEMPT: string = 'It is exempt from VAT';
const ISSUE: string = 'Issue the new invoice';
const PAYS: string = 'The customer pays';
const VAT_OF_CONSULTING: string = 'VAT of Consulting';
const EXEMPTION: string = 'E: Exempt from VAT';
const REASON_OF_CONSULTING: string = 'Why there is no VAT on Consulting';
const OPEN_DIALOG: string = 'dialog[open]';
const [NO_VAT_STATED, VAT_STATED, REASON_UNCLEAR]: VatQuestionModel[] = VAT_STATEMENT_QUESTIONS;
const STANDARD: object = { rate: 19, categoryCode: 'S' };

// the questions once the last one is answered.
const NO_QUESTIONS: Record<string, FakeAnswer> = { [`GET ${BOOKKEEPING_BASE_URL}/vat-questions`]: { status: 200, body: [] } };

// how long a dialog may take to open: the first one loads the chunks of the dialog and of the fields of its form.
const DIALOG_TIMEOUT: number = 5000;

let errors: unknown[];

function resolvePath(question: VatQuestionModel | undefined): string {
    return `invoices/${question?.invoiceId}/vat-correction`;
}

// what the api answers for books with the question given, whose invoice states what the preview says once it is corrected.
function getAnswers(
    question: VatQuestionModel | undefined,
    preview: FakeAnswer | VatInvoiceCorrectionPreviewModel = INVOICE_CORRECTION_PREVIEW,
    corrected: FakeAnswer = { status: 201, body: toJson(CORRECTED_INVOICE) }
): Record<string, FakeAnswer> {
    const url: string = `POST ${BOOKKEEPING_BASE_URL}/${resolvePath(question)}`;
    const answers: Record<string, unknown> = {
        settings: VAT_SETTINGS,
        'vat-questions': question == undefined ? [] : [question],
        'posting-rule-sets': [POSTING_RULE_SET_2026],
        'vat-purchase-accounts': VAT_PURCHASE_ACCOUNTS,
        'vat-payment-accounts': VAT_PAYMENT_ACCOUNTS,
        [`entries/${ENTRY_IDS.invoice}`]: ENTRIES.at(-1)
    };
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        ...Object.fromEntries(Object.entries(answers).map(([path, body]) => {
            return [`GET ${BOOKKEEPING_BASE_URL}/${path}`, { status: 200, body: toJson(body) }];
        })),
        [url]: corrected,
        [`${url}-preview`]: 'status' in preview ? preview : { status: 200, body: toJson(preview) },
        [`POST ${BOOKKEEPING_BASE_URL}/entries/${ENTRY_IDS.invoice}/vat-records`]: { status: 200, body: toJson(ENTRIES.at(-1)) }
    };
}

async function render(question: VatQuestionModel | undefined): Promise<[ComponentFixture<VatQuestionsComponent>, HTMLElement]> {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL, canPostEntries: true }),
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
    const fixture: ComponentFixture<VatQuestionsComponent> = TestBed.createComponent(VatQuestionsComponent);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    await BookkeepingTestingUtilities.settle(fixture, getAnswers(question));
    return [fixture, root];
}

// opens a dialog of the question, whose code loads only then, and answers what it asks the api.
async function open(
    question: VatQuestionModel | undefined,
    answers: Record<string, FakeAnswer>,
    label: string = CORRECT
): Promise<[ComponentFixture<VatQuestionsComponent>, HTMLElement, HTMLElement, TestRequest[]]> {
    const [fixture, root] = await render(question);
    FormTestingUtilities.click(root, label);
    const dialog: HTMLElement = await vi.waitFor(() => {
        TestBed.tick();
        const element: HTMLElement | null = document.querySelector(OPEN_DIALOG);
        if (element == undefined) {
            throw new Error('The dialog is not open.');
        }
        return element;
    }, DIALOG_TIMEOUT);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
    // the fields of its form load their code only then
    await vi.waitFor(async () => {
        requests.push(...await BookkeepingTestingUtilities.settle(fixture, answers));
        const preview: FakeAnswer | undefined = answers[`POST ${BOOKKEEPING_BASE_URL}/${resolvePath(question)}-preview`];
        if (label === CORRECT && preview?.status === 200 && dialog.querySelector('form label') == undefined) {
            throw new Error('The form is not loaded.');
        }
    }, DIALOG_TIMEOUT);
    return [fixture, root, dialog, requests];
}

// chooses an option, and answers what the dialog asks the api after it.
async function choose(
    fixture: ComponentFixture<VatQuestionsComponent>,
    dialog: HTMLElement,
    label: string,
    option: string,
    answers: Record<string, FakeAnswer>
): Promise<TestRequest[]> {
    await BookkeepingTestingUtilities.select(fixture, dialog, label, option);
    return await BookkeepingTestingUtilities.settle(fixture, answers);
}

function findPreviewed(requests: TestRequest[], question: VatQuestionModel | undefined): unknown {
    return BookkeepingTestingUtilities.findRequest(requests, `${resolvePath(question)}-preview`)?.request.body;
}

function findIssued(requests: TestRequest[], question: VatQuestionModel | undefined): unknown {
    return BookkeepingTestingUtilities.findRequest(requests, resolvePath(question))?.request.body;
}

// the totals of the preview, by what they are called.
function getTotals(dialog: HTMLElement): string {
    return BookkeepingTestingUtilities.getText(dialog.querySelector('section'));
}

function getChoice(dialog: HTMLElement, label: string): string {
    const element: HTMLLabelElement | undefined = [...dialog.querySelectorAll('label')]
        .find(candidate => candidate.textContent.replace('*', '').trim() === label);
    return BookkeepingTestingUtilities.getText(dialog.querySelector(`[role="combobox"][aria-labelledby="${element?.id ?? ''}"]`));
}

describe('VatInvoiceCorrectionDialogComponent', () => {
    let restoreDialogs: () => void;

    beforeEach(() => {
        errors = [];
        restoreDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        restoreDialogs();
        document.body.replaceChildren();
    });

    test('keeps the total of an invoice that lacks its VAT, and issues what the api filled in', async () => {
        const [fixture, root, dialog, opened] = await open(NO_VAT_STATED, getAnswers(NO_VAT_STATED));

        // the api chooses the VAT, so that nobody has to know it
        expect(findPreviewed(opened, NO_VAT_STATED)).toEqual({ isTotalKept: true });
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain(NO_VAT_STATED?.message);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('10 Hours at €80.00 before VAT');
        expect(getChoice(dialog, VAT_OF_CONSULTING)).toBe('19% VAT');
        expect(getChoice(dialog, PAYS)).toContain('The same total');
        // 1,190 − 476 = 714
        expect(getTotals(dialog)).toBe(
            'What the new invoice states Total until now €1,190.00 New total €1,190.00 VAT in it €190.00 Paid already €476.00 Still to pay €714.00'
        );

        FormTestingUtilities.click(dialog, ISSUE);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, { ...getAnswers(NO_VAT_STATED), ...NO_QUESTIONS });

        expect(findIssued(requests, NO_VAT_STATED)).toEqual({
            vats: [STANDARD, STANDARD],
            isTotalKept: true,
            textBeforeItems: INVOICE_CORRECTION_PREVIEW.textBeforeItems,
            textAfterItems: INVOICE_CORRECTION_PREVIEW.textAfterItems
        });
        expect(document.querySelector(OPEN_DIALOG)).toBeNull();
        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('The invoice RE-2026-0034 was issued.');
        expect(root.querySelectorAll('ngx-vat-question')).toHaveLength(0);
        expect(errors).toEqual([]);
    });

    test('puts the VAT on top once the customer agreed to it', async () => {
        const onTop: Record<string, FakeAnswer> = getAnswers(NO_VAT_STATED, INVOICE_CORRECTION_ON_TOP);
        const [fixture, , dialog] = await open(NO_VAT_STATED, getAnswers(NO_VAT_STATED));

        const previewed: TestRequest[] = await choose(fixture, dialog, PAYS, 'The VAT on top', onTop);

        expect(findPreviewed(previewed, NO_VAT_STATED)).toEqual({ isTotalKept: false });
        // 1,416.10 − 476 = 940.10
        expect(getTotals(dialog)).toContain('New total €1,416.10 VAT in it €226.10 Paid already €476.00 Still to pay €940.10');

        FormTestingUtilities.click(dialog, ISSUE);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, onTop);
        expect(findIssued(requests, NO_VAT_STATED)).toMatchObject({ isTotalKept: false, vats: [STANDARD, STANDARD] });
    });

    test('takes another VAT for one item, and asks why it has none', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers(NO_VAT_STATED);
        const [fixture, , dialog] = await open(NO_VAT_STATED, answers);

        const reduced: TestRequest[] = await choose(fixture, dialog, VAT_OF_CONSULTING, '7% VAT', answers);
        expect(findPreviewed(reduced, NO_VAT_STATED)).toEqual({ isTotalKept: true, vats: [{ rate: 7, categoryCode: 'S' }, STANDARD] });

        // the api refuses an item without its reason, so nothing is asked before there is one
        expect(await choose(fixture, dialog, VAT_OF_CONSULTING, EXEMPTION, answers)).toEqual([]);
        expect(getTotals(dialog)).toBe('What the new invoice states Fill in the form to see the new total.');

        const reason: string = 'Exempt from VAT, § 4 no. 21 UStG.';
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, REASON_OF_CONSULTING), reason);
        const exempt: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        const vats: object[] = [{ rate: 0, categoryCode: 'E', exemptionReason: reason }, STANDARD];
        expect(findPreviewed(exempt, NO_VAT_STATED)).toEqual({ isTotalKept: true, vats });

        FormTestingUtilities.click(dialog, ISSUE);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(findIssued(requests, NO_VAT_STATED)).toMatchObject({ vats });
    });

    test('offers what may be sold to a customer abroad, which says its reason itself', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers(NO_VAT_STATED, INVOICE_CORRECTION_ABROAD);
        const [fixture, , dialog] = await open(NO_VAT_STATED, answers);
        const [service, taxed, , abroad] = INVOICE_CORRECTION_ABROAD.vatOptions;
        expect(getChoice(dialog, VAT_OF_CONSULTING)).toBe('A service');
        expect(FormTestingUtilities.findLabelledInput(dialog, REASON_OF_CONSULTING)).toBeUndefined();

        // of the same category and rate, so only the kind tells them apart
        const previewed: TestRequest[] = await choose(fixture, dialog, VAT_OF_CONSULTING, 'Work at a place in another EU country', answers);
        expect(findPreviewed(previewed, NO_VAT_STATED)).toEqual({ isTotalKept: true, vats: [abroad, service] });
        expect(FormTestingUtilities.findLabelledInput(dialog, REASON_OF_CONSULTING)).toBeUndefined();
        expect(getChoice(dialog, VAT_OF_CONSULTING)).toBe('Work at a place in another EU country');

        // what is exempt in Germany has no reason yet
        await choose(fixture, dialog, VAT_OF_CONSULTING, EXEMPTION, answers);
        expect(FormTestingUtilities.findLabelledInput(dialog, REASON_OF_CONSULTING)?.required).toBe(true);
        await choose(fixture, dialog, VAT_OF_CONSULTING, '19% VAT', answers);
        FormTestingUtilities.click(dialog, ISSUE);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(findIssued(requests, NO_VAT_STATED)).toMatchObject({ vats: [taxed, service] });
    });

    test('describes what an option is of', async () => {
        const [fixture, , dialog] = await open(NO_VAT_STATED, getAnswers(NO_VAT_STATED, INVOICE_CORRECTION_ABROAD));
        dialog.querySelector<HTMLElement>('[role="combobox"][aria-labelledby]')?.click();
        await BookkeepingTestingUtilities.render(fixture);
        const [service, taxed, exempt] = [...document.querySelectorAll('[role="option"]')].map(option => BookkeepingTestingUtilities.getText(option));
        expect(service).toContain('A service Such as software, hosting, advertising or advice for a business.');
        expect(taxed).toBe('19% VAT Something taxed in Germany');
        expect(exempt).toBe(EXEMPTION);
    });

    test('issues nothing while an item without VAT lacks its reason', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers(NO_VAT_STATED);
        const [fixture, , dialog] = await open(NO_VAT_STATED, answers);
        await choose(fixture, dialog, VAT_OF_CONSULTING, EXEMPTION, answers);

        FormTestingUtilities.click(dialog, ISSUE);

        expect(await BookkeepingTestingUtilities.settle(fixture, answers)).toEqual([]);
        expect(document.querySelector(OPEN_DIALOG)).toBe(dialog);
    });

    test('has the user say what the customer pays where VAT was stated that isn\'t charged', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers(VAT_STATED, INVOICE_CORRECTION_WITHOUT_VAT);
        const [fixture, , dialog] = await open(VAT_STATED, answers);

        // a small business has one VAT to state, so there is nothing to choose
        expect(dialog.querySelector('[role="combobox"][aria-labelledby]')).not.toBeNull();
        expect(FormTestingUtilities.findLabelledInput(dialog, REASON_OF_CONSULTING)).toBeUndefined();
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain(`Consulting ${EXEMPTION} Hosting ${EXEMPTION}`);
        expect(getTotals(dialog)).toContain('Fill in the form to see the new total.');
        FormTestingUtilities.click(dialog, ISSUE);
        expect(await BookkeepingTestingUtilities.settle(fixture, answers)).toEqual([]);

        // 1,000 without the 190 of VAT, of 1,190 paid
        const less: Record<string, FakeAnswer> = getAnswers(VAT_STATED, { ...INVOICE_CORRECTION_WITHOUT_VAT, total: '1000' });
        await choose(fixture, dialog, PAYS, 'Less by the VAT', less);
        expect(getTotals(dialog)).toContain('New total €1,000.00 VAT in it €0.00 Paid already €1,190.00 Paid too much €190.00');

        FormTestingUtilities.click(dialog, ISSUE);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, less);
        expect(findIssued(requests, VAT_STATED)).toMatchObject({ isTotalKept: false, vats: [SMALL_BUSINESS_VAT, SMALL_BUSINESS_VAT] });
    });

    test('keeps a text the user changed, and lets the others follow the api', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers(NO_VAT_STATED);
        const [fixture, , dialog] = await open(NO_VAT_STATED, answers);
        const [before]: HTMLTextAreaElement[] = [...dialog.querySelectorAll('textarea')];
        await BookkeepingTestingUtilities.type(fixture, before, 'We are sorry for the mistake.');

        const others: VatInvoiceCorrectionPreviewModel = {
            ...INVOICE_CORRECTION_ON_TOP,
            textBeforeItems: ['Not taken.'],
            textAfterItems: ['Please pay the difference.']
        };
        await choose(fixture, dialog, PAYS, 'The VAT on top', getAnswers(NO_VAT_STATED, others));
        expect([...dialog.querySelectorAll('textarea')].map(({ value }) => value)).toEqual([
            'We are sorry for the mistake.',
            'Please pay the difference.'
        ]);

        FormTestingUtilities.click(dialog, ISSUE);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(findIssued(requests, NO_VAT_STATED)).toMatchObject({
            textBeforeItems: ['We are sorry for the mistake.'],
            textAfterItems: ['Please pay the difference.']
        });
    });

    test('says why the api refuses the correction, and issues nothing', async () => {
        const message: string = 'The invoice RE-2026-0031 is in a closed fiscal year.';
        const refused: FakeAnswer = { status: 409, body: { status: 409, name: 'ConflictError', message, paragraphs: [message] } };
        const [, , dialog] = await open(NO_VAT_STATED, getAnswers(NO_VAT_STATED, refused));

        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('[role="alert"]'))).toBe(`Error ${message}`);
        const issue: HTMLButtonElement | undefined = [...dialog.querySelectorAll('button')].find(button => button.textContent.trim() === ISSUE);
        expect(issue?.disabled).toBe(true);
        expect(errors).toEqual([]);
    });

    test('stays open when the api refuses to issue it', async () => {
        const [fixture, , dialog] = await open(NO_VAT_STATED, getAnswers(NO_VAT_STATED));

        FormTestingUtilities.click(dialog, ISSUE);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(NO_VAT_STATED, undefined, { status: 409 }));

        expect(errors).toHaveLength(1);
        expect(document.querySelector(OPEN_DIALOG)).toBe(dialog);
    });

    test('lets an invoice whose reason is unclear be exempt, by its entry', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers(REASON_UNCLEAR);
        const [fixture, root, dialog] = await open(REASON_UNCLEAR, answers, EXEMPT);

        expect(BookkeepingTestingUtilities.getText(dialog)).toContain(REASON_UNCLEAR?.message);
        expect([...dialog.querySelectorAll('tbody tr')]).toHaveLength(3);

        FormTestingUtilities.click(dialog, 'Save the answer');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, { ...getAnswers(NO_VAT_STATED), ...NO_QUESTIONS });
        expect(BookkeepingTestingUtilities.findRequest(requests, `entries/${ENTRY_IDS.invoice}/vat-records`)?.request.body)
            .toMatchObject({ vatRecords: [{ accountId: ACCOUNT_IDS.outputTax }] });
        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('The answer was saved.');
    });

    test('offers to correct an invoice whose reason is unclear as well, and any other only that', async () => {
        const buttons: (root: HTMLElement) => string[] = root => {
            return [...root.querySelectorAll('ngx-vat-question button')].map(button => button.textContent.trim());
        };
        const [, unclear] = await render(REASON_UNCLEAR);
        expect(buttons(unclear)).toEqual([EXEMPT, CORRECT]);
        TestBed.resetTestingModule();

        // its entry is known as well, but it states the wrong VAT for sure
        const [, wrong] = await render(NO_VAT_STATED == undefined ? undefined : { ...NO_VAT_STATED, entryId: ENTRY_IDS.invoice });
        expect(buttons(wrong)).toEqual([CORRECT]);
    });
});
