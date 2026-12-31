import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BookkeepingSettingsModel, ErrorResponseBody, ExpenseModel, VatCase, VatInvoiceSaleQuestionModel, VatQuestionKind, VatQuestionModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, BOOKKEEPING_BASE_URL, ENTRIES, ENTRY_IDS, EXPENSE_IDS, HOSTING_EXPENSE, LICENSE_EXPENSE, LONG_HOSTING_EXPENSE, PHONE_EXPENSE, POSTING_RULE_SET_2026, RECORDED_EXPENSE, REPLACING_INVOICE_ID, SETTINGS, TAXED_FOREIGN_EXPENSE, toJson, VAT_CONTINUITY_QUESTION, VAT_COUNTRY_QUESTION, VAT_EU_QUESTION, VAT_EU_TAXED_QUESTION, VAT_EXCHANGE_RATE_QUESTION, VAT_INVOICE_KINDS, VAT_INVOICE_SALE_QUESTION, VAT_NO_QUESTION, VAT_NUMBER_CHECK, VAT_NUMBER_QUESTIONS, VAT_PAYMENT_ACCOUNTS, VAT_PURCHASE_ACCOUNTS, VAT_QUESTIONS, VAT_REPLACEMENT, VAT_SALE_NUMBER, VAT_SALE_NUMBER_QUESTIONS, VAT_SALE_QUESTION, VAT_SETTINGS, VAT_TAXED_QUESTION, VAT_UNCLEAR_SALE_QUESTION } from '../fixtures/bookkeeping.fixtures';
import { VatQuestionsComponent } from './vat-questions.component';

const SAVE_LABEL: string = 'Save the answer';
const RECEIVED_LABEL: string = 'Received on';
const PERFORMED_LABEL: string = 'Done from';
const REPLACES_LABEL: string = 'The invoice replaces';
const QUESTIONS: string = `GET ${BOOKKEEPING_BASE_URL}/vat-questions`;
const RECORDS_PATH: string = `entries/${ENTRY_IDS.invoice}/vat-records`;
const RECEIVED_PATH: string = `expenses/${EXPENSE_IDS.recorded}/vat-answer`;
const PERFORMANCE_PATH: string = `expenses/${EXPENSE_IDS.phone}/vat-answer`;
const REASON_PATH: string = `expenses/${EXPENSE_IDS.license}/vat-answer`;
const OPEN_DIALOG: string = 'dialog[open]';

// how long a dialog may take to open: the first one loads the chunks of the dialog and of the fields of its form.
const DIALOG_TIMEOUT: number = 5000;

let errors: unknown[];

// what the api answers for books with the questions given.
function getAnswers(
    questions: VatQuestionModel[],
    others: Record<string, FakeAnswer> = {},
    settings: BookkeepingSettingsModel = VAT_SETTINGS
): Record<string, FakeAnswer> {
    const answers: Record<string, unknown> = {
        'GET settings': settings,
        'GET vat-questions': questions,
        'GET posting-rule-sets': [POSTING_RULE_SET_2026],
        'GET vat-purchase-accounts': VAT_PURCHASE_ACCOUNTS,
        'GET vat-payment-accounts': VAT_PAYMENT_ACCOUNTS,
        [`GET entries/${ENTRY_IDS.invoice}`]: ENTRIES.at(-1),
        [`POST ${RECORDS_PATH}`]: ENTRIES.at(-1),
        [`GET expenses/${EXPENSE_IDS.recorded}`]: RECORDED_EXPENSE,
        [`GET expenses/${EXPENSE_IDS.phone}`]: PHONE_EXPENSE,
        [`GET expenses/${EXPENSE_IDS.license}`]: LICENSE_EXPENSE,
        'GET vat-purchase-question': VAT_EU_QUESTION,
        'GET expenses': { items: [LICENSE_EXPENSE], totalAmount: 1 },
        [`PUT ${RECEIVED_PATH}`]: RECORDED_EXPENSE,
        [`PUT ${REASON_PATH}`]: LICENSE_EXPENSE,
        [`PUT ${PERFORMANCE_PATH}`]: PHONE_EXPENSE,
        [`GET expenses/${LONG_HOSTING_EXPENSE.id}`]: LONG_HOSTING_EXPENSE,
        [`PUT expenses/${LONG_HOSTING_EXPENSE.id}/vat-answer`]: LONG_HOSTING_EXPENSE,
        [`GET expenses/${TAXED_FOREIGN_EXPENSE.id}`]: TAXED_FOREIGN_EXPENSE,
        [`PUT expenses/${TAXED_FOREIGN_EXPENSE.id}/vat-answer`]: TAXED_FOREIGN_EXPENSE,
        'GET vat-purchase-question?rate=19': VAT_EU_TAXED_QUESTION,
        [`PUT invoices/${REPLACING_INVOICE_ID}/vat-replacement`]: VAT_REPLACEMENT
    };
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        ...Object.fromEntries(Object.entries(answers).map(([route, body]) => {
            return [route.replace(' ', ` ${BOOKKEEPING_BASE_URL}/`), { status: 200, body: toJson(body) }];
        })),
        ...others
    };
}

async function render(
    answers: Record<string, FakeAnswer>,
    canAnswer: boolean = true,
    canManageExpenses: boolean = true
): Promise<[ComponentFixture<VatQuestionsComponent>, HTMLElement]> {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
    const fixture: ComponentFixture<VatQuestionsComponent> = TestBed.createComponent(VatQuestionsComponent);
    fixture.componentRef.setInput('canAnswer', canAnswer);
    fixture.componentRef.setInput('canManageExpenses', canManageExpenses);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    await BookkeepingTestingUtilities.settle(fixture, answers);
    return [fixture, root];
}

function getItems(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>('ngx-vat-question')];
}

function getItem(root: HTMLElement, index: number): HTMLElement {
    const item: HTMLElement | undefined = getItems(root)[index];
    if (item == undefined) {
        throw new Error(`There is no question ${index}.`);
    }
    return item;
}

// the code of the field that asks what was sold loads only once it shows.
async function waitForField(
    fixture: ComponentFixture<VatQuestionsComponent>,
    root: HTMLElement,
    answers: Record<string, FakeAnswer>
): Promise<void> {
    await vi.waitFor(async () => {
        await BookkeepingTestingUtilities.settle(fixture, answers);
        if (root.querySelector('ngx-vat-question-sale-field fieldset') == undefined) {
            throw new Error('The field is not loaded.');
        }
    }, DIALOG_TIMEOUT);
}

function findBody(requests: TestRequest[], path: string): unknown {
    return BookkeepingTestingUtilities.findRequest(requests, path)?.request.body;
}

// opens the dialog of the question about an entry, whose code loads only then, and answers what it asks the api.
async function openRecords(
    fixture: ComponentFixture<VatQuestionsComponent>,
    root: HTMLElement,
    answers: Record<string, FakeAnswer>
): Promise<HTMLElement> {
    FormTestingUtilities.click(getItem(root, 0), 'Say what it means for the VAT');
    const dialog: HTMLElement = await vi.waitFor(() => {
        TestBed.tick();
        const element: HTMLElement | null = document.querySelector(OPEN_DIALOG);
        if (element == undefined) {
            throw new Error('The dialog is not open.');
        }
        return element;
    }, DIALOG_TIMEOUT);
    await BookkeepingTestingUtilities.settle(fixture, answers);
    return dialog;
}

function getRefusal(status: number, message: string): ErrorResponseBody {
    return { status, name: 'BadRequestError', message, paragraphs: [message] };
}

describe('VatQuestionsComponent', () => {
    let restoreDialogs: () => void;

    beforeEach(() => {
        errors = [];
        restoreDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        restoreDialogs();
        document.body.replaceChildren();
    });

    test('shows each question with what it is about', async () => {
        const [, root] = await render(getAnswers(VAT_QUESTIONS), false, false);

        expect(getItems(root).map(item => BookkeepingTestingUtilities.getText(item))).toEqual([
            `Entry 4 · 03/10/2026 · Invoice RE-2026-0001 to Example Ltd. ${VAT_QUESTIONS[0]?.message}`,
            `Sample Stationery Inc. · SS-118 · 03/20/2026 ${VAT_QUESTIONS[1]?.message}`,
            `Sample Telecom Ltd. · ST-2026-77 · 04/02/2026 ${VAT_QUESTIONS[2]?.message}`,
            VAT_QUESTIONS[3]?.message,
            VAT_QUESTIONS[4]?.message,
            VAT_QUESTIONS[5]?.message,
            `Example Hosting Ltd. · EH-2026-04 · 04/10/2026 ${VAT_QUESTIONS[6]?.message}`
        ]);
        expect(root.querySelector('button')).toBeNull();
    });

    test.each<[string, boolean, boolean, number[]]>([
        ['entries and invoices to those who may post', true, false, [0, 3]],
        ['expenses to those who may manage them', false, true, [1, 2, 6]]
    ])('leaves the questions about %s', async (_, canAnswer, canManageExpenses, answerable) => {
        const [, root] = await render(getAnswers(VAT_QUESTIONS), canAnswer, canManageExpenses);

        expect(getItems(root).flatMap((item, index) => item.querySelector('button') == undefined ? [] : [index])).toEqual(answerable);
    });

    test('leaves what is settled in the books, or by itself, to its message', async () => {
        const [, root] = await render(getAnswers([...VAT_QUESTIONS, VAT_EXCHANGE_RATE_QUESTION]));

        expect(BookkeepingTestingUtilities.getText(getItem(root, 7))).toBe(VAT_EXCHANGE_RATE_QUESTION.message);
        for (const index of [4, 5, 7]) {
            expect(getItem(root, index).querySelector('button, form, input')).toBeNull();
        }
    });

    test('says that none is open', async () => {
        const [, root] = await render(getAnswers([]));

        expect(BookkeepingTestingUtilities.getText(root)).toBe('Open questions about the VAT No question about the VAT is open.');
    });

    test('shows nothing while the books have no VAT method', async () => {
        const [, root] = await render(getAnswers([], {}, SETTINGS));

        expect(BookkeepingTestingUtilities.getText(root)).toBe('');
    });

    test('saves the day an expense was received, and keeps what is typed for the others', async () => {
        const [fixture, root] = await render(getAnswers(VAT_QUESTIONS));
        const started: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(getItem(root, 2), PERFORMED_LABEL);
        await BookkeepingTestingUtilities.type(fixture, started, '01/01/2026');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(getItem(root, 1), RECEIVED_LABEL), '04/01/2026');

        FormTestingUtilities.click(getItem(root, 1), SAVE_LABEL);
        const left: VatQuestionModel[] = VAT_QUESTIONS.filter(({ kind }) => kind !== VatQuestionKind.RECEIVED);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(left));

        expect(findBody(requests, RECEIVED_PATH)).toEqual({ receivedOn: new Date('2026-04-01T00:00:00.000Z') });
        expect(getItems(root)).toHaveLength(6);
        expect(FormTestingUtilities.findLabelledInput(getItem(root, 1), PERFORMED_LABEL)).toBe(started);
        expect(started?.value).toBe('01/01/2026');
        // the button that had the focus is gone
        const status: HTMLElement | null = root.querySelector('p[role="status"]');
        expect(status?.textContent).toBe('The answer was saved.');
        expect(document.activeElement).toBe(status);
        // the entry and the expenses it already has aren't loaded again
        const loaded: string[] = requests.filter(({ request }) => request.method === 'GET').map(({ request }) => request.url);
        expect(new Set(loaded)).toEqual(new Set([`${BOOKKEEPING_BASE_URL}/settings`, `${BOOKKEEPING_BASE_URL}/vat-questions`]));
    });

    test('saves one day of what an expense pays for as its first and its last', async () => {
        const [fixture, root] = await render(getAnswers(VAT_QUESTIONS));
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(getItem(root, 2), PERFORMED_LABEL), '04/02/2026');

        FormTestingUtilities.click(getItem(root, 2), SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers([]));

        const day: Date = new Date('2026-04-02T00:00:00.000Z');
        expect(findBody(requests, PERFORMANCE_PATH)).toEqual({ performanceStart: day, performanceEnd: day });
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-list'))).toBe('No question about the VAT is open.');
    });

    test.each<[string, string[]]>([
        ['RE-2026-0009', ['RE-2026-0009']],
        ['None, it is for something else', []]
    ])('saves what an invoice replaces: %s', async (option, replacedInvoiceNumbers) => {
        const [fixture, root] = await render(getAnswers(VAT_QUESTIONS));
        await BookkeepingTestingUtilities.select(fixture, getItem(root, 3), REPLACES_LABEL, option);

        FormTestingUtilities.click(getItem(root, 3), SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers([]));

        expect(findBody(requests, `invoices/${REPLACING_INVOICE_ID}/vat-replacement`)).toEqual({ replacedInvoiceNumbers });
    });

    test('saves why the document of a recorded expense states no VAT, with the country it was answered for', async () => {
        const [fixture, root] = await render(getAnswers(VAT_QUESTIONS));
        const item: HTMLElement = getItem(root, 6);
        // the country is only the one its VAT ID starts with, so the user can choose another
        expect(FormTestingUtilities.findLabelledCombobox(item, 'Country the supplier is based in')?.value).toBe('Ireland');
        await BookkeepingTestingUtilities.select(fixture, item, 'What did you buy?', 'Work done in Germany');
        await BookkeepingTestingUtilities.select(fixture, item, 'VAT rate you owe', '7%');

        FormTestingUtilities.click(item, SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_QUESTIONS.slice(0, 6)));

        expect(findBody(requests, REASON_PATH)).toEqual({ countryId: 'IE', vatKind: 'REVERSE_CHARGE', owedRate: 7 });
        expect(getItems(root)).toHaveLength(6);
    });

    test('asks about the amounts of the next VAT rate anew once one is answered', async () => {
        const ofRate: (rate: number) => VatQuestionModel[] = rate => [{ ...VAT_TAXED_QUESTION, rate }];
        const [fixture, root] = await render(getAnswers(ofRate(0)));
        await BookkeepingTestingUtilities.select(fixture, getItem(root, 0), 'What did you buy?', 'A service');

        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(ofRate(19)));

        expect(FormTestingUtilities.findLabelledSelect(getItem(root, 0), 'What did you buy?')?.selectedOptions[0]?.textContent.trim()).toBe('');
    });

    test('starts with the reason of the last expense of the same supplier, and says so', async () => {
        const [, root] = await render(getAnswers(VAT_QUESTIONS, {
            [`GET ${BOOKKEEPING_BASE_URL}/expenses`]: { status: 200, body: toJson({ items: [LICENSE_EXPENSE, HOSTING_EXPENSE], totalAmount: 2 }) }
        }));

        const item: HTMLElement = getItem(root, 6);
        expect(FormTestingUtilities.findLabelledSelect(item, 'What did you buy?')?.selectedOptions[0]?.textContent.trim()).toBe('A service');
        expect(BookkeepingTestingUtilities.getText(item)).toContain('The VAT treatment is filled in as for EH-2026-03, the last document of this supplier.');
    });

    test('saves what the VAT of a supplier from abroad is, for its rate', async () => {
        const [fixture, root] = await render(getAnswers([VAT_TAXED_QUESTION]));
        await BookkeepingTestingUtilities.select(fixture, getItem(root, 0), 'What did you buy?', 'Something the supplier sold in Germany');

        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers([]));

        expect(findBody(requests, `expenses/${TAXED_FOREIGN_EXPENSE.id}/vat-answer`)).toEqual({ countryId: 'IE', rate: 19, vatKind: 'SUPPLIER_VAT' });
    });

    test('takes the country alone for VAT of a supplier of the country of the books', async () => {
        const unknown: ExpenseModel = { ...TAXED_FOREIGN_EXPENSE, supplier: { name: 'Sample' } };
        const answers: Record<string, FakeAnswer> = getAnswers([VAT_TAXED_QUESTION], {
            [`GET ${BOOKKEEPING_BASE_URL}/expenses/${unknown.id}`]: { status: 200, body: toJson(unknown) },
            [`GET ${BOOKKEEPING_BASE_URL}/vat-purchase-question?rate=19`]: { status: 200, body: toJson(VAT_COUNTRY_QUESTION) }
        });
        const [fixture, root] = await render(answers);
        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        await expect(BookkeepingTestingUtilities.settle(fixture, answers)).resolves.toEqual([]);

        await BookkeepingTestingUtilities.choose(
            fixture,
            FormTestingUtilities.findLabelledCombobox(getItem(root, 0), 'Country the supplier is based in'),
            'Germany'
        );
        // the country isn't the whole answer while what is asked about it loads
        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        const loading: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers([VAT_TAXED_QUESTION], {
            [`GET ${BOOKKEEPING_BASE_URL}/vat-purchase-question?rate=19`]: { status: 200, body: toJson(VAT_NO_QUESTION) }
        }));
        expect(loading.map(({ request }) => request.method)).toEqual(['GET']);
        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers([]));

        expect(findBody(requests, `expenses/${unknown.id}/vat-answer`)).toEqual({ countryId: 'DE' });
    });

    test.each<[string, boolean]>([
        ['All the time, like hosting or a support contract', true],
        ['Finished at the end, like a project', false]
    ])('saves how something of more than a year was supplied: %s', async (option, isContinuous) => {
        const [fixture, root] = await render(getAnswers([VAT_CONTINUITY_QUESTION]));
        await BookkeepingTestingUtilities.select(fixture, getItem(root, 0), 'How it was supplied', option);

        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers([]));

        expect(findBody(requests, `expenses/${LONG_HOSTING_EXPENSE.id}/vat-answer`)).toEqual({ isContinuous });
    });

    test('asks what was sold with each item of an invoice without VAT, starting with what is most likely', async () => {
        const path: string = `invoices/${VAT_UNCLEAR_SALE_QUESTION.invoiceId}`;
        const answers: Record<string, FakeAnswer> = getAnswers([VAT_UNCLEAR_SALE_QUESTION], {
            [`GET ${BOOKKEEPING_BASE_URL}/${path}/vat-sale-question`]: { status: 200, body: toJson(VAT_INVOICE_SALE_QUESTION) },
            [`PUT ${BOOKKEEPING_BASE_URL}/${path}/vat-sale-answer`]: { status: 200, body: toJson(VAT_INVOICE_KINDS) }
        });
        const [fixture, root] = await render(answers);
        await waitForField(fixture, root, answers);
        const item: HTMLElement = getItem(root, 0);
        expect(BookkeepingTestingUtilities.getText(item.querySelector('legend'))).toBe('What did you sell?');
        expect([...item.querySelectorAll('label')].map(label => label.textContent.replace('*', '').trim())).toEqual(['Hosting', 'Building']);
        // what follows from the answer shows without opening it
        expect(BookkeepingTestingUtilities.getText(item)).toContain('You state it in the advance return and in the EU sales list.');

        await BookkeepingTestingUtilities.select(fixture, item, 'Building', 'Work at a place in another EU country');
        FormTestingUtilities.click(item, SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, { ...answers, [QUESTIONS]: { status: 200, body: [] } });
        expect(findBody(requests, `${path}/vat-sale-answer`)).toEqual({ kinds: ['SERVICE_TO_EU', 'WORK_IN_EU'] });
        expect(getItems(root)).toHaveLength(0);
        expect(errors).toEqual([]);
    });

    test('sends what was sold only once every item says it', async () => {
        const path: string = `invoices/${VAT_UNCLEAR_SALE_QUESTION.invoiceId}`;
        // eslint-disable-next-line unicorn/no-null -- the api answers null where nothing is more likely
        const open: VatInvoiceSaleQuestionModel = { ...VAT_INVOICE_SALE_QUESTION, question: { ...VAT_SALE_QUESTION, proposedKind: null } };
        const answers: Record<string, FakeAnswer> = getAnswers([VAT_UNCLEAR_SALE_QUESTION], {
            [`GET ${BOOKKEEPING_BASE_URL}/${path}/vat-sale-question`]: { status: 200, body: toJson(open) },
            [`PUT ${BOOKKEEPING_BASE_URL}/${path}/vat-sale-answer`]: { status: 200, body: toJson(VAT_INVOICE_KINDS) }
        });
        const [fixture, root] = await render(answers);
        await waitForField(fixture, root, answers);
        await BookkeepingTestingUtilities.select(fixture, getItem(root, 0), 'Hosting', 'A service');
        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        expect(await BookkeepingTestingUtilities.settle(fixture, answers)).toEqual([]);
        await BookkeepingTestingUtilities.select(fixture, getItem(root, 0), 'Building', 'A service');
        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(findBody(requests, `${path}/vat-sale-answer`)).toEqual({ kinds: ['SERVICE_TO_EU', 'SERVICE_TO_EU'] });
    });

    test('takes why a customer is a business, and only names a VAT ID that another invoice settles', async () => {
        const path: string = `vat-number-checks/${VAT_NUMBER_CHECK.id}/explanation`;
        const answers: Record<string, FakeAnswer> = getAnswers(VAT_NUMBER_QUESTIONS, {
            [`PUT ${BOOKKEEPING_BASE_URL}/${path}`]: { status: 200, body: toJson(VAT_NUMBER_CHECK) }
        });
        const [fixture, root] = await render(answers);
        const [explained, reissued]: HTMLElement[] = getItems(root);
        expect(BookkeepingTestingUtilities.getText(reissued)).toBe(VAT_NUMBER_QUESTIONS[1]?.message);
        expect(BookkeepingTestingUtilities.getText(explained)).toContain('Keep what shows it, like an extract of the commercial register.');

        // spaces explain nothing
        const field: HTMLTextAreaElement | undefined = FormTestingUtilities.findLabelledTextarea(explained, 'Your explanation');
        await BookkeepingTestingUtilities.type(fixture, field, '  ');
        FormTestingUtilities.click(explained, SAVE_LABEL);
        expect(await BookkeepingTestingUtilities.settle(fixture, answers)).toEqual([]);

        await BookkeepingTestingUtilities.type(fixture, field, ' Founded in March ');
        FormTestingUtilities.click(explained, SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, { ...answers, [QUESTIONS]: { status: 200, body: [] } });
        expect(findBody(requests, path)).toEqual({ explanation: 'Founded in March' });
        expect(getItems(root)).toHaveLength(0);
        expect(errors).toEqual([]);
    });

    test('takes the VAT ID a customer told later, for an invoice and for an entry', async () => {
        const [ofInvoice, ofEntry]: string[] = VAT_SALE_NUMBER_QUESTIONS.map(({ invoiceId, entryId }) => {
            return invoiceId == undefined ? `entries/${entryId}/vat-number` : `invoices/${invoiceId}/vat-number`;
        });
        const answers: Record<string, FakeAnswer> = getAnswers(VAT_SALE_NUMBER_QUESTIONS, {
            [`PUT ${BOOKKEEPING_BASE_URL}/${ofInvoice}`]: { status: 200, body: toJson(VAT_SALE_NUMBER) },
            [`PUT ${BOOKKEEPING_BASE_URL}/${ofEntry}`]: { status: 200, body: toJson(VAT_SALE_NUMBER) }
        });
        const [fixture, root] = await render(answers);
        const findField: (index: number) => HTMLInputElement | undefined
            = index => FormTestingUtilities.findLabelledInput(getItem(root, index), 'VAT ID of the customer');

        // spaces are no VAT ID
        await BookkeepingTestingUtilities.type(fixture, findField(0), '  ');
        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        expect(await BookkeepingTestingUtilities.settle(fixture, answers)).toEqual([]);

        for (const [index, path] of [ofInvoice, ofEntry].entries()) {
            await BookkeepingTestingUtilities.type(fixture, findField(index), ' ATU12345678 ');
            FormTestingUtilities.click(getItem(root, index), SAVE_LABEL);
            const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
            expect(findBody(requests, path ?? '')).toEqual({ vatNumber: 'ATU12345678' });
        }
        expect(errors).toEqual([]);
    });

    test('hands on that what was sold couldn\'t be asked, and sends nothing', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers([VAT_UNCLEAR_SALE_QUESTION], {
            [`GET ${BOOKKEEPING_BASE_URL}/invoices/${VAT_UNCLEAR_SALE_QUESTION.invoiceId}/vat-sale-question`]: { status: 503 }
        });
        const [fixture, root] = await render(answers);
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, answers);
            expect(errors).toHaveLength(1);
        }, DIALOG_TIMEOUT);
        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        expect(await BookkeepingTestingUtilities.settle(fixture, answers)).toEqual([]);
        expect(getItems(root)).toHaveLength(1);
    });

    test('sends nothing for an empty answer', async () => {
        const [fixture, root] = await render(getAnswers([...VAT_QUESTIONS, VAT_CONTINUITY_QUESTION, VAT_TAXED_QUESTION]));

        for (const index of [1, 2, 3, 6, 7, 8]) {
            FormTestingUtilities.click(getItem(root, index), SAVE_LABEL);
        }

        await expect(BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_QUESTIONS))).resolves.toEqual([]);
    });

    test('keeps a question whose answer the api refuses', async () => {
        const [fixture, root] = await render(getAnswers(VAT_QUESTIONS));
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(getItem(root, 1), RECEIVED_LABEL), '04/01/2026');

        FormTestingUtilities.click(getItem(root, 1), SAVE_LABEL);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_QUESTIONS, {
            [`PUT ${BOOKKEEPING_BASE_URL}/${RECEIVED_PATH}`]: { status: 409, body: getRefusal(409, 'It is closed.') }
        }));

        expect(errors).toHaveLength(1);
        expect(getItems(root)).toHaveLength(7);
        expect(root.querySelector('p[role="status"]')?.textContent).toBe('');
    });

    test('says what an entry means for the VAT by its lines, and saves it', async () => {
        const [fixture, root] = await render(getAnswers(VAT_QUESTIONS));
        const dialog: HTMLElement = await openRecords(fixture, root, getAnswers(VAT_QUESTIONS));

        expect([...dialog.querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row)))
            .toEqual(['1400 Receivables €1,190.00', '8400 Revenue 19 % €1,000.00', '1776 Output tax 19 % €190.00']);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('19 % VAT on €1,000.00: €190.00.');
        expect(FormTestingUtilities.findLabelledInput(dialog, 'Document date')).toBeUndefined();

        FormTestingUtilities.click(dialog, SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_QUESTIONS.slice(1)));

        expect(findBody(requests, RECORDS_PATH)).toEqual({
            vatRecords: [{ case: VatCase.TAXED, rate: 19, net: '1000.00', tax: '190.00', accountId: ACCOUNT_IDS.outputTax }]
        });
        expect(document.querySelector(OPEN_DIALOG)).toBeNull();
        expect(getItems(root)).toHaveLength(6);
    });

    test('asks only what the VAT of something bought is for an entry that pays it, and saves it', async () => {
        const path: string = `entries/${ENTRY_IDS.rent}/vat-records`;
        const rent: FakeAnswer = { status: 200, body: toJson(ENTRIES.find(({ entry }) => entry.id === ENTRY_IDS.rent)) };
        const questions: VatQuestionModel[] = VAT_QUESTIONS.slice(0, 1).map(question => ({ ...question, entryId: ENTRY_IDS.rent }));
        const answers: Record<string, FakeAnswer> = getAnswers(questions, {
            [`GET ${BOOKKEEPING_BASE_URL}/entries/${ENTRY_IDS.rent}`]: rent,
            [`POST ${BOOKKEEPING_BASE_URL}/${path}`]: rent
        });
        const [fixture, root] = await render(answers);
        const dialog: HTMLElement = await openRecords(fixture, root, answers);
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.settle(fixture, answers);
            await BookkeepingTestingUtilities.select(fixture, dialog, 'Does this payment hold VAT? (4210 Rent)', 'No VAT applies');
        });
        expect(dialog.querySelector('ngx-journal-entry-vat-field')).toBeNull();

        FormTestingUtilities.click(dialog, SAVE_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(findBody(requests, path)).toEqual({ vatRecords: [{ case: VatCase.NO_EFFECT }] });
    });

    test('shows the problem of a value the api refuses', async () => {
        const [fixture, root] = await render(getAnswers(VAT_QUESTIONS));
        const dialog: HTMLElement = await openRecords(fixture, root, getAnswers(VAT_QUESTIONS));
        const message: string = 'needs to be below 0';

        FormTestingUtilities.click(dialog, SAVE_LABEL);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(VAT_QUESTIONS, {
            [`POST ${BOOKKEEPING_BASE_URL}/${RECORDS_PATH}`]: {
                status: 400,
                body: { ...getRefusal(400, message), problems: [{ key: 'vatRecords.0.net', code: 'invalid', message }] }
            }
        }));

        expect(BookkeepingTestingUtilities.getText(dialog)).toContain(message);
        expect(errors).toEqual([]);
    });

    test('shows ten questions a page, and the page before once the only one of the last is answered', async () => {
        const questions: VatQuestionModel[] = VAT_QUESTIONS
            .filter(({ kind }) => kind === VatQuestionKind.REPLACEMENT)
            .flatMap(question => Array.from({ length: 11 }, (_, index) => {
                return { ...question, invoiceId: `invoice-${index}`, message: `Question ${index}` };
            }));
        const [fixture, root] = await render(getAnswers(questions));
        expect(getItems(root)).toHaveLength(10);

        FormTestingUtilities.click(root, 'Next page');
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(questions));
        expect(getItems(root).map(item => item.querySelector('p')?.textContent)).toEqual(['Question 10']);

        await BookkeepingTestingUtilities.select(fixture, getItem(root, 0), REPLACES_LABEL, 'RE-2026-0007');
        FormTestingUtilities.click(getItem(root, 0), SAVE_LABEL);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(questions.slice(0, 10), {
            [`PUT ${BOOKKEEPING_BASE_URL}/invoices/invoice-10/vat-replacement`]: { status: 200, body: toJson(VAT_REPLACEMENT) }
        }));

        expect(getItems(root)).toHaveLength(10);
    });

    test('says when they couldn\'t be loaded', async () => {
        const [, root] = await render(getAnswers([], { [QUESTIONS]: { status: 503 } }));

        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="alert"]'))).not.toBe('');
    });
});