import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BookkeepingSettingsModel, ErrorResponseBody, VatMethod, VatMethodOfferModel, VatMethodPreviewModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, DUE_VAT_OFFERS, REFUSED_VAT_OFFER, SETTINGS, toJson, UNORDERED_PAYMENTS, VAT_APPLICATION, VAT_METHOD_PREVIEW, VAT_OFFERS_BY_CHOICE, VAT_QUESTIONS, VAT_SETTINGS, VAT_STATEMENT_QUESTIONS } from '../fixtures/bookkeeping.fixtures';
import { VatMethodComponent } from './vat-method.component';

const SETTINGS_URL: string = `${BOOKKEEPING_BASE_URL}/settings`;
const OFFERS_URL: string = `${SETTINGS_URL}/vat-method-offers`;
const PREVIEW_URL: string = `${SETTINGS_URL}/vat-method-preview`;
const CHANGE_LABEL: string = 'What changes';
const SAVE_LABEL: string = 'Save the VAT method';
const PREVIEW: string = `POST ${PREVIEW_URL}`;
const METHOD_LABEL: string = 'The VAT is owed';
const VALID_FROM_LABEL: string = 'Valid from';
const BEFORE_LABEL: string = 'The VAT was owed before';
const INVOICE_PAYMENT: string = 'Invoice 2026-041 (€2,380.00)';
const CASH_PAYMENT: string = 'Cash sale, receipt 118 (€450.50)';
const BEFORE: string = 'Before the payment that exceeded the limit';
const SINCE: string = 'It exceeded the limit, or came in after that';
const CHOOSE_LABEL: string = 'Choose the VAT method';
const OPEN_DIALOG: string = 'dialog[open]';

// how long a dialog may take to open: the first one loads the chunks of the dialog and of the fields of its form.
const DIALOG_TIMEOUT: number = 5000;

// what the api answers for books with the settings given.
function getAnswers(
    settings: BookkeepingSettingsModel,
    preview: FakeAnswer = { status: 200, body: toJson(VAT_METHOD_PREVIEW) },
    offers: VatMethodOfferModel[] = []
): Record<string, FakeAnswer> {
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${SETTINGS_URL}`]: { status: 200, body: toJson(settings) },
        [`GET ${OFFERS_URL}`]: { status: 200, body: toJson(offers) },
        [`PATCH ${SETTINGS_URL}`]: { status: 200, body: toJson(VAT_SETTINGS) },
        [PREVIEW]: preview
    };
}

async function render(
    settings: BookkeepingSettingsModel,
    canManage: boolean = true,
    offers: VatMethodOfferModel[] = []
): Promise<[ComponentFixture<VatMethodComponent>, HTMLElement]> {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    const fixture: ComponentFixture<VatMethodComponent> = TestBed.createComponent(VatMethodComponent);
    fixture.componentRef.setInput('canManage', canManage);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    await BookkeepingTestingUtilities.settle(fixture, getAnswers(settings, undefined, offers));
    return [fixture, root];
}

// opens the dialog, whose code loads only then, and answers what it asks the api.
async function open(
    fixture: ComponentFixture<VatMethodComponent>,
    root: HTMLElement,
    label: string,
    answers: Record<string, FakeAnswer>
): Promise<HTMLElement> {
    FormTestingUtilities.click(root, label);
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

// chooses an option of each select, and answers what the dialog asks the api after each.
async function choose(
    fixture: ComponentFixture<VatMethodComponent>,
    dialog: HTMLElement,
    answers: Record<string, FakeAnswer>,
    options: Record<string, string>
): Promise<TestRequest[]> {
    const requests: TestRequest[] = [];
    for (const [label, option] of Object.entries(options)) {
        await BookkeepingTestingUtilities.select(fixture, dialog, label, option);
        requests.push(...await BookkeepingTestingUtilities.settle(fixture, answers));
    }
    return requests;
}

describe('VatMethodComponent', () => {
    let restoreDialogs: () => void;

    beforeEach(() => {
        restoreDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        restoreDialogs();
        Reflect.deleteProperty(navigator, 'clipboard');
        document.body.replaceChildren();
    });

    test('says that no method is chosen, with its button only for those who may choose one', async () => {
        const [fixture, root] = await render(SETTINGS, false);

        expect(BookkeepingTestingUtilities.getText(root)).toContain('No VAT method is chosen yet.');
        expect(root.querySelector('button')).toBeNull();

        fixture.componentRef.setInput('canManage', true);
        await BookkeepingTestingUtilities.render(fixture);
        expect(BookkeepingTestingUtilities.getText(root.querySelector('button'))).toBe(CHOOSE_LABEL);
    });

    test('shows the method with its first day and how the VAT was owed before', async () => {
        const [, root] = await render({
            ...SETTINGS,
            vatMethods: [
                { method: VatMethod.RECEIVED, validFrom: new Date('2026-04-01T00:00:00.000Z'), before: VatMethod.NO_VAT },
                { method: VatMethod.INVOICED, validFrom: new Date('2027-01-01T00:00:00.000Z') }
            ]
        });

        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe([
            'The VAT was owed before 04/01/2026 Not at all, the company charges no VAT',
            'The VAT is owed from 04/01/2026 on By payments',
            'The VAT is owed from 01/01/2027 on By invoices'
        ].join(' '));
    });

    test('says that a small business charges no VAT, and which change the law asks it for', async () => {
        const [fixture, root] = await render(SETTINGS, true, VAT_OFFERS_BY_CHOICE);
        expect(BookkeepingTestingUtilities.getText(root)).toContain('The company charges no VAT. Start to charge VAT');
        expect(root.querySelector('ui-callout')).toBeNull();
        fixture.destroy();

        TestBed.resetTestingModule();
        const [, due] = await render(SETTINGS, true, DUE_VAT_OFFERS);
        const texts: string[] = [...due.querySelectorAll('ui-callout')].map(callout => BookkeepingTestingUtilities.getText(callout));
        expect(texts).toHaveLength(2);
        expect(texts[0]).toContain('VAT by payments from 05/12/2026 on You received more than €100,000.00 in 2026');
    });

    test('asks the api for the changes only for those who may make one', async () => {
        const [fixture, root] = await render(SETTINGS, false, DUE_VAT_OFFERS);
        expect(root.querySelector('ui-callout')).toBeNull();
        fixture.componentRef.setInput('canManage', true);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers(SETTINGS, undefined, DUE_VAT_OFFERS));
        expect(root.querySelectorAll('ui-callout')).toHaveLength(2);
    });

    test('starts with the change the law asks for, says what to write to the tax office and saves it', async () => {
        const copied: string[] = [];
        // jsdom has no clipboard, which is a boundary of the browser
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
                writeText: (text: string): Promise<void> => {
                    copied.push(text);
                    return Promise.resolve();
                }
            }
        });
        const preview: VatMethodPreviewModel = {
            ...VAT_METHOD_PREVIEW,
            questions: [...VAT_QUESTIONS, ...VAT_STATEMENT_QUESTIONS],
            draftIds: ['draft'],
            recurringInvoiceIds: ['monthly', 'yearly']
        };
        const answers: Record<string, FakeAnswer> = getAnswers(SETTINGS, { status: 200, body: toJson(preview) }, DUE_VAT_OFFERS);
        const [fixture, root] = await render(SETTINGS, true, DUE_VAT_OFFERS);
        const dialog: HTMLElement = await open(fixture, root, 'Start to charge VAT', answers);

        const text: string = BookkeepingTestingUtilities.getText(dialog);
        expect(text).toContain('Antrag auf Berechnung der Umsatzsteuer nach vereinnahmten Entgelten');
        // the seven questions and the three about invoices
        expect(text).toContain('Open questions 10 Of them, invoices to correct 3 Drafts of invoices to change 1 Recurring invoices to change 2');
        expect(text).toContain('They can\'t be issued until you change the VAT of their items.');
        expect(text).not.toContain(VALID_FROM_LABEL);
        FormTestingUtilities.click(dialog, 'Copy the text');
        await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(copied).toEqual([VAT_APPLICATION]);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The text was copied.');

        FormTestingUtilities.click(dialog, SAVE_LABEL);
        const saved: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(BookkeepingTestingUtilities.findRequest(saved, 'settings')?.request.body).toEqual({
            vatMethod: { method: VatMethod.RECEIVED, validFrom: new Date('2026-05-12T00:00:00.000Z'), before: VatMethod.NO_VAT }
        });
        // what the law asks for may be done now
        expect(saved.some(({ request }) => request.url === OFFERS_URL)).toBe(true);
    });

    test('says how to copy the text where the browser refuses to', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers(SETTINGS, undefined, DUE_VAT_OFFERS);
        const [fixture, root] = await render(SETTINGS, true, DUE_VAT_OFFERS);
        const dialog: HTMLElement = await open(fixture, root, 'Start to charge VAT', answers);
        FormTestingUtilities.click(dialog, 'Copy the text');
        await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The text couldn\'t be copied. Select it and copy it by hand.');
    });

    test('says until when a change binds the company, and why it can\'t make another one yet', async () => {
        const offers: VatMethodOfferModel[] = [...VAT_OFFERS_BY_CHOICE, REFUSED_VAT_OFFER];
        const answers: Record<string, FakeAnswer> = getAnswers(SETTINGS, undefined, offers);
        const [fixture, root] = await render(SETTINGS, true, offers);
        const dialog: HTMLElement = await open(fixture, root, 'Start to charge VAT', answers);
        // nothing is due, so nothing is chosen for the user
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('Nothing is changed before you save.');

        await choose(fixture, dialog, answers, { [CHANGE_LABEL]: 'VAT by invoices from 01/01/2027 on' });
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The company is bound to this until 12/31/2031.');
        expect(dialog.querySelector('table')).not.toBeNull();

        const refused: TestRequest[] = await choose(fixture, dialog, answers, { [CHANGE_LABEL]: 'No VAT from 01/01/2027 on' });
        expect(refused).toEqual([]);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('It can charge none from 1 January 2030 on at the earliest.');
        expect(dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    });

    test('lets the user describe another change themselves', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers(SETTINGS, undefined, VAT_OFFERS_BY_CHOICE);
        const [fixture, root] = await render(SETTINGS, true, VAT_OFFERS_BY_CHOICE);
        const dialog: HTMLElement = await open(fixture, root, 'Start to charge VAT', answers);
        expect(BookkeepingTestingUtilities.getText(dialog)).not.toContain(VALID_FROM_LABEL);
        const previews: TestRequest[] = await choose(fixture, dialog, answers, {
            [CHANGE_LABEL]: 'Something else',
            [METHOD_LABEL]: 'By payments',
            [VALID_FROM_LABEL]: 'January 2025'
        });
        expect(previews.map(({ request }) => request.body)).toEqual([
            { method: VatMethod.RECEIVED, validFrom: new Date('2025-01-01T00:00:00.000Z') }
        ]);
    });

    test('shows the VAT of each month before it saves the method', async () => {
        const [fixture, root] = await render(SETTINGS);
        const answers: Record<string, FakeAnswer> = getAnswers(SETTINGS);
        const dialog: HTMLElement = await open(fixture, root, CHOOSE_LABEL, answers);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('Nothing is changed before you save.');

        const previews: TestRequest[] = await choose(fixture, dialog, answers, {
            [METHOD_LABEL]: 'By invoices',
            [VALID_FROM_LABEL]: 'January 2026'
        });

        const method: object = { method: VatMethod.INVOICED, validFrom: new Date('2026-01-01T00:00:00.000Z') };
        expect(previews.map(({ request }) => [request.method, request.url, request.body])).toEqual([['POST', PREVIEW_URL, method]]);
        // 570 - 86.45, -190 - 20.40 and 380 - 41.80, together 760 - 148.65
        expect([...dialog.querySelectorAll('tr')].map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            'Month VAT on sales Deducted VAT To pay',
            'Jan 2026 €570.00 €86.45 €483.55',
            'Feb 2026 -€190.00 €20.40 -€210.40',
            'Mar 2026 €380.00 €41.80 €338.20',
            'Total €760.00 €148.65 €611.35'
        ]);
        const text: string = BookkeepingTestingUtilities.getText(dialog);
        expect(text).toContain('Entries whose VAT is worked out 14 Entries posted to correct the VAT 2 Open questions 7');
        expect(text).toContain('The months are incomplete until the open questions are settled');
        expect(text).not.toContain(BEFORE_LABEL);

        FormTestingUtilities.click(dialog, 'Save the VAT method');
        const saved: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);

        expect(BookkeepingTestingUtilities.findRequest(saved, 'settings')?.request.body).toEqual({ vatMethod: method });
        expect(document.querySelector(OPEN_DIALOG)).toBeNull();
        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('The VAT method was saved.');
        expect(BookkeepingTestingUtilities.getText(root)).toContain('The VAT is owed from 01/01/2026 on By invoices');
    });

    test('offers the first day of the books and the first one of each later month', async () => {
        const [fixture, root] = await render(SETTINGS);
        const dialog: HTMLElement = await open(fixture, root, CHOOSE_LABEL, getAnswers(SETTINGS));
        [...dialog.querySelectorAll<HTMLElement>('[role="combobox"]')][1]?.click();
        await BookkeepingTestingUtilities.render(fixture);

        const options: string[] = [...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim());
        // the two fiscal years of the fixtures
        expect([options.length, options[0], options.at(-1)]).toEqual([24, 'January 2025', 'December 2026']);
    });

    test('asks how the VAT was owed before only where the books need it, and again for another day', async () => {
        const [fixture, root] = await render(SETTINGS);
        const needing: Record<string, FakeAnswer> = getAnswers(SETTINGS, { status: 200, body: toJson({ ...VAT_METHOD_PREVIEW, needsBefore: true }) });
        const dialog: HTMLElement = await open(fixture, root, CHOOSE_LABEL, needing);
        await choose(fixture, dialog, needing, { [METHOD_LABEL]: 'By payments', [VALID_FROM_LABEL]: 'March 2026' });

        expect(BookkeepingTestingUtilities.getText(dialog)).toContain(BEFORE_LABEL);
        // the months depend on the answer
        expect(dialog.querySelector('table')).toBeNull();

        // once it is sent, the api says that it needs none
        const answered: TestRequest[] = await choose(fixture, dialog, getAnswers(SETTINGS), { [BEFORE_LABEL]: 'By payments' });
        expect(answered.at(-1)?.request.body)
            .toEqual({ method: VatMethod.RECEIVED, validFrom: new Date('2026-03-01T00:00:00.000Z'), before: VatMethod.RECEIVED });
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain(BEFORE_LABEL);
        expect(dialog.querySelector('table')).not.toBeNull();

        const other: TestRequest[] = await choose(fixture, dialog, getAnswers(SETTINGS), { [VALID_FROM_LABEL]: 'January 2025' });
        expect(other.at(-1)?.request.body).toEqual({ method: VatMethod.RECEIVED, validFrom: new Date('2025-01-01T00:00:00.000Z') });
        expect(BookkeepingTestingUtilities.getText(dialog)).not.toContain(BEFORE_LABEL);
    });

    test('asks which payments came in before the limit was exceeded, and saves the method only once that is said for each', async () => {
        const preview: VatMethodPreviewModel = { ...VAT_METHOD_PREVIEW, unorderedPayments: UNORDERED_PAYMENTS };
        const answers: Record<string, FakeAnswer> = getAnswers(SETTINGS, { status: 200, body: toJson(preview) }, DUE_VAT_OFFERS);
        const [fixture, root] = await render(SETTINGS, true, DUE_VAT_OFFERS);
        const dialog: HTMLElement = await open(fixture, root, 'Start to charge VAT', answers);

        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('The books don\'t say in which order these payments came in.');
        expect(dialog.querySelector('table')).toBeNull();
        FormTestingUtilities.click(dialog, SAVE_LABEL);
        expect(await BookkeepingTestingUtilities.settle(fixture, answers)).toEqual([]);

        // the api isn't asked before both are said, as one alone may be impossible
        expect(await choose(fixture, dialog, answers, { [INVOICE_PAYMENT]: SINCE })).toEqual([]);
        expect(dialog.querySelector('table')).toBeNull();

        const message: string = 'The payments said to have come in on 2026-05-12 before the limit was exceeded can\'t be those.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        await choose(fixture, dialog, getAnswers(SETTINGS, { status: 409, body }, DUE_VAT_OFFERS), { [CASH_PAYMENT]: SINCE });
        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('[role="alert"] ui-callout'))).toContain(message);

        // the question stays, so that the user can correct what they said
        const said: TestRequest[] = await choose(fixture, dialog, answers, { [CASH_PAYMENT]: BEFORE });
        const method: object = {
            method: VatMethod.RECEIVED,
            validFrom: new Date('2026-05-12T00:00:00.000Z'),
            before: VatMethod.NO_VAT,
            untaxedPaymentIds: [UNORDERED_PAYMENTS[1]?.id]
        };
        expect(said.map(({ request }) => request.body)).toEqual([method]);
        expect(dialog.querySelector('table')).not.toBeNull();

        FormTestingUtilities.click(dialog, SAVE_LABEL);
        const saved: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(BookkeepingTestingUtilities.findRequest(saved, 'settings')?.request.body).toEqual({ vatMethod: method });
    });

    test('takes that none of the payments came in before, and asks again for another method', async () => {
        const preview: VatMethodPreviewModel = { ...VAT_METHOD_PREVIEW, unorderedPayments: UNORDERED_PAYMENTS };
        const answers: Record<string, FakeAnswer> = getAnswers(SETTINGS, { status: 200, body: toJson(preview) }, DUE_VAT_OFFERS);
        const [fixture, root] = await render(SETTINGS, true, DUE_VAT_OFFERS);
        const dialog: HTMLElement = await open(fixture, root, 'Start to charge VAT', answers);

        const said: TestRequest[] = await choose(fixture, dialog, answers, { [INVOICE_PAYMENT]: SINCE, [CASH_PAYMENT]: SINCE });
        expect(said.map(({ request }) => request.body)).toEqual([expect.objectContaining({ untaxedPaymentIds: [] })]);
        expect(dialog.querySelector('table')).not.toBeNull();

        const other: TestRequest[] = await choose(fixture, dialog, answers, { [CHANGE_LABEL]: 'VAT by invoices from 05/12/2026 on' });
        expect(other.map(({ request }) => request.body)).toEqual([
            { method: VatMethod.INVOICED, validFrom: new Date('2026-05-12T00:00:00.000Z'), before: VatMethod.NO_VAT }
        ]);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('Cash sale, receipt 118 (€450.50)');
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('Nothing is changed before you save.');

        // the payments are of the day, which a method the user describes themselves may not start on
        await choose(fixture, dialog, getAnswers(SETTINGS, undefined, DUE_VAT_OFFERS), {
            [CHANGE_LABEL]: 'Something else',
            [METHOD_LABEL]: 'By payments',
            [VALID_FROM_LABEL]: 'January 2026'
        });
        expect(BookkeepingTestingUtilities.getText(dialog)).not.toContain('Cash sale');
        expect(dialog.querySelector('table')).not.toBeNull();
    });

    test('says why the api refuses the method instead of the months', async () => {
        const message: string = 'The invoice RE-1 from before 2026-01-01 states VAT.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        const [fixture, root] = await render(VAT_SETTINGS);
        const dialog: HTMLElement = await open(fixture, root, 'Change the VAT method', getAnswers(VAT_SETTINGS, { status: 409, body }));

        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('[role="alert"] ui-callout'))).toContain(message);
        expect(dialog.querySelector('table')).toBeNull();
    });
});