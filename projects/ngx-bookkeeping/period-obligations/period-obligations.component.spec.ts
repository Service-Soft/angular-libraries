import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookkeepingFile, BookkeepingFileUtilities, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BookkeepingFiscalYearObligationsModel, BookkeepingObligationExporterModel, BookkeepingObligationModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, createVatReturn, FISCAL_YEAR_IDS, FISCAL_YEAR_REQUIREMENTS_2026, POSTING_RULE_SET_2026, toJson, VAT_RETURN_EXPORTERS, VAT_RETURN_FILL_IN, VAT_VALUES_OBLIGATION } from '../fixtures/bookkeeping.fixtures';
import { PeriodObligationsComponent } from './period-obligations.component';

const OBLIGATIONS_PATH: string = 'obligations';
const FULFILLMENT_PATH: string = `fiscal-years/${FISCAL_YEAR_IDS.year2026}/obligations/ustg/vat-return-2026-03/fulfillment`;
const FILL_IN_PATH: string = `fiscal-years/${FISCAL_YEAR_IDS.year2026}/obligations/ustg/vat-return-2026-03/fill-in`;
const EXPORT_PATH: string = `fiscal-years/${FISCAL_YEAR_IDS.year2026}/obligations/ustg/vat-return-2026-03/export`;
const MARK_LABEL: string = 'Mark as done';

// how long a dialog may take to open: the first one loads its chunk.
const DIALOG_TIMEOUT: number = 5000;

const JANUARY: BookkeepingObligationModel = createVatReturn(2026, 1, '95', true);
const FEBRUARY: BookkeepingObligationModel = createVatReturn(2026, 2, '-86.4');
const MARCH: BookkeepingObligationModel = createVatReturn(2026, 3, '171');
const APRIL: BookkeepingObligationModel = createVatReturn(2026, 4, '0');
const MAY: BookkeepingObligationModel = createVatReturn(2026, 5, '0');

// eslint-disable-next-line unicorn/no-null -- the api answers null for one that isn't done
const ADOPTION: BookkeepingObligationModel = { ...APRIL, conformance: 'hgb-corporation', name: 'adoption', title: 'Adoption', fulfillableFrom: null };

let errors: unknown[];

// what the api answers, whose obligations of 2026 can change while a test runs.
function getAnswers(of2026: BookkeepingObligationModel[], others: Record<string, FakeAnswer> = {}): Record<string, FakeAnswer> {
    const years: BookkeepingFiscalYearObligationsModel[] = [
        { fiscalYearId: FISCAL_YEAR_IDS.year2025, obligations: [ADOPTION] },
        { fiscalYearId: FISCAL_YEAR_IDS.year2026, obligations: of2026 }
    ];
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${BOOKKEEPING_BASE_URL}/${OBLIGATIONS_PATH}`]: { status: 200, body: toJson(years) },
        ...others
    };
}

async function render(
    answers: Record<string, FakeAnswer>,
    inputs: Record<string, unknown> = {}
): Promise<[ComponentFixture<PeriodObligationsComponent>, HTMLElement]> {
    TestBed.configureTestingModule({
        providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
    const fixture: ComponentFixture<PeriodObligationsComponent> = TestBed.createComponent(PeriodObligationsComponent);
    for (const [name, value] of Object.entries(inputs)) {
        fixture.componentRef.setInput(name, value);
    }
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    await BookkeepingTestingUtilities.settle(fixture, answers);
    return [fixture, root];
}

// the texts of the obligations outside of, or inside of those that are done.
function getTexts(root: HTMLElement, isDone: boolean = false): string[] {
    return [...root.querySelectorAll<HTMLElement>('ngx-obligation')]
        .filter(element => (element.closest('ui-details') != undefined) === isDone)
        .map(element => BookkeepingTestingUtilities.getText(element));
}

function getAmountInput(root: HTMLElement): HTMLInputElement {
    const input: HTMLInputElement | undefined = FormTestingUtilities.findLabelledInput(root, 'Amount filed');
    if (input == undefined) {
        throw new Error('There is no input of the amount.');
    }
    return input;
}

function getButton(root: HTMLElement, label: string): HTMLButtonElement {
    const button: HTMLButtonElement | null = root.querySelector(`button[aria-label^="${label}"]`);
    if (button == undefined) {
        throw new Error(`There is no button "${label}".`);
    }
    return button;
}

async function waitForDialog(): Promise<HTMLElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const element: HTMLElement | null = document.querySelector('dialog[open]');
        if (element == undefined) {
            throw new Error('The dialog is not open.');
        }
        return element;
    }, DIALOG_TIMEOUT);
}

describe('PeriodObligationsComponent', () => {
    let restoreDialogs: () => void;

    beforeEach(() => {
        errors = [];
        restoreDialogs = DialogTestingUtilities.addModalDialogs();
        vi.useFakeTimers({ now: new Date('2026-04-05T12:00:00.000Z'), toFake: ['Date'] });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        restoreDialogs();
        document.body.replaceChildren();
    });

    test('should show what can be done now, what comes next and what is done', async () => {
        const [, root] = await render(getAnswers([JANUARY, FEBRUARY, MARCH, APRIL, MAY]), { heading: 'VAT returns' });
        expect(root.querySelector('ui-heading')?.textContent.trim()).toBe('VAT returns');

        const due: string[] = getTexts(root);
        expect(due).toHaveLength(2);
        // the VAT of February goes back to the company, and its deadline, 10 March, has passed
        expect(due[0]).toContain('Advance VAT return for 02/2026');
        expect(due[0]).toContain('Overdue');
        expect(due[0]).toContain('You get back €86.40');
        expect(due[1]).toContain('Advance VAT return for 03/2026');
        expect(due[1]).toContain('Open');
        expect(due[1]).toContain('To pay €171.00');
        expect(root.textContent).toContain('Next: Advance VAT return for 04/2026, from 05/01/2026 to 05/10/2026.');
        expect(root.textContent).not.toContain('05/2026');

        const done: string[] = getTexts(root, true);
        expect(root.querySelector('summary')?.textContent.trim()).toBe('Done (1)');
        expect(done).toHaveLength(1);
        expect(done[0]).toContain('Done on 02/08/2026');
        // what the whole fiscal year asks for is in its annual statement
        expect(root.textContent).not.toContain('Adoption');
        expect(errors).toEqual([]);
    });

    test('should be due on its last day', async () => {
        vi.setSystemTime(new Date('2026-04-10T12:00:00.000Z'));
        const [, root] = await render(getAnswers([MARCH]));
        expect(getTexts(root)[0]).toContain('Open');
        expect(getTexts(root)[0]).not.toContain('Overdue');
    });

    test('should show only those of its conformance, and nothing without any', async () => {
        const [, root] = await render(getAnswers([MARCH, { ...FEBRUARY, conformance: 'other' }]), { conformance: 'ustg' });
        expect(getTexts(root)).toHaveLength(1);
        document.body.replaceChildren();
        TestBed.resetTestingModule();

        const [, empty] = await render(getAnswers([]));
        expect(empty.querySelector('ui-heading')).toBeNull();
        expect(BookkeepingTestingUtilities.getText(empty)).toBe('');
    });

    test('should say that nothing is due', async () => {
        const [, root] = await render(getAnswers([JANUARY, APRIL]));
        expect(root.textContent).toContain('Nothing is due at the moment.');
        expect(getTexts(root)).toHaveLength(0);
    });

    test('should mark a return as filed with what the books come to, and load all of them again', async () => {
        const filed: BookkeepingObligationModel = { ...MARCH, fulfilledAt: '2026-04-05T00:00:00.000Z' };
        const [fixture, root] = await render(getAnswers([MARCH, APRIL]));
        expect(getAmountInput(root).value).toBe('171');

        FormTestingUtilities.click(root, MARK_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers([filed, APRIL], {
            [`PUT ${BOOKKEEPING_BASE_URL}/${FULFILLMENT_PATH}`]: { status: 200, body: toJson(filed) }
        }));
        expect(BookkeepingTestingUtilities.findRequest(requests, FULFILLMENT_PATH)?.request.body)
            .toEqual({ fulfilledAt: new Date('2026-04-05T00:00:00.000Z'), amount: '171.00' });
        expect(BookkeepingTestingUtilities.findRequest(requests, OBLIGATIONS_PATH)).toBeDefined();
        expect(getTexts(root)).toHaveLength(0);
        expect(getTexts(root, true)).toHaveLength(1);
        const status: Element | null = root.querySelector('[role="status"][tabindex="-1"]');
        expect(status?.textContent).toBe('Advance VAT return for 03/2026: It was marked as done.');
        expect(document.activeElement).toBe(status);
    });

    test('should say that another amount isn\'t what the books come to, and need one', async () => {
        const [fixture, root] = await render(getAnswers([MARCH]));
        expect(root.textContent).not.toContain('The books come to');
        await BookkeepingTestingUtilities.type(fixture, getAmountInput(root), '-200.5');
        expect(root.textContent).toContain('The books come to €171.00. Check what was filed');
        await BookkeepingTestingUtilities.type(fixture, getAmountInput(root), '');
        expect(getButton(root, MARK_LABEL).disabled).toBe(true);
        await BookkeepingTestingUtilities.type(fixture, getAmountInput(root), '-200.5');

        FormTestingUtilities.click(root, MARK_LABEL);
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers([MARCH], {
            [`PUT ${BOOKKEEPING_BASE_URL}/${FULFILLMENT_PATH}`]: { status: 200, body: toJson(MARCH) }
        }));
        expect(BookkeepingTestingUtilities.findRequest(requests, FULFILLMENT_PATH)?.request.body)
            .toEqual({ fulfilledAt: new Date('2026-04-05T00:00:00.000Z'), amount: '-200.50' });
    });

    test('should ask for the amount of a return the books can\'t tell', async () => {
        // eslint-disable-next-line unicorn/no-null -- the api answers null for an amount it can't tell
        const [, root] = await render(getAnswers([{ ...MARCH, amount: null, fillIn: false }]));
        expect(getAmountInput(root).value).toBe('');
        expect(getButton(root, MARK_LABEL).disabled).toBe(true);
        expect(root.querySelector('button[aria-label^="Fill in"]')).toBeNull();
    });

    test('should keep what was typed while the api refuses it', async () => {
        const [fixture, root] = await render(getAnswers([MARCH]));
        await BookkeepingTestingUtilities.type(fixture, getAmountInput(root), '180');
        FormTestingUtilities.click(root, MARK_LABEL);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers([MARCH], {
            [`PUT ${BOOKKEEPING_BASE_URL}/${FULFILLMENT_PATH}`]: {
                status: 409,
                body: { status: 409, name: 'ConflictError', message: 'A question is open.', paragraphs: ['A question is open.'] }
            }
        }));
        expect(errors).toHaveLength(1);
        expect(getAmountInput(root).value).toBe('180');
        expect(getTexts(root)).toHaveLength(1);
    });

    test('should take a return back', async () => {
        const filed: BookkeepingObligationModel = { ...MARCH, fulfilledAt: '2026-04-05T00:00:00.000Z' };
        const [fixture, root] = await render(getAnswers([filed]));
        getButton(root, 'Undo').click();
        await BookkeepingTestingUtilities.settle(fixture, getAnswers([MARCH], {
            [`DELETE ${BOOKKEEPING_BASE_URL}/${FULFILLMENT_PATH}`]: { status: 200, body: toJson(MARCH) }
        }));
        expect(getTexts(root)).toHaveLength(1);
        expect(root.querySelector('[role="status"][tabindex="-1"]')?.textContent).toBe('Advance VAT return for 03/2026: It is open again.');
    });

    test('should show how to fill in a return', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers([MARCH], {
            [`GET ${BOOKKEEPING_BASE_URL}/${FILL_IN_PATH}`]: { status: 200, body: toJson(VAT_RETURN_FILL_IN) }
        });
        const [fixture, root] = await render(answers);
        getButton(root, 'Fill in').click();
        await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(BookkeepingTestingUtilities.getText(await waitForDialog())).toContain('Umsatzsteuer-Voranmeldung 03/2026');
    });

    test('should download a return in each format of the api while it is open', async () => {
        const saved: BookkeepingFile[] = [];
        vi.spyOn(BookkeepingFileUtilities, 'save').mockImplementation(file => saved.push(file));
        const exporters: BookkeepingObligationExporterModel[] = VAT_RETURN_EXPORTERS;
        const answers: Record<string, FakeAnswer> = getAnswers([{ ...JANUARY, exporters }, { ...MARCH, exporters }, { ...APRIL, exporters }], {
            [`GET ${BOOKKEEPING_BASE_URL}/${EXPORT_PATH}`]: { status: 200, body: new Blob(['{}']) }
        });
        const [fixture, root] = await render(answers);
        const labels: (string | null)[] = [...root.querySelectorAll('button[aria-label^="Download"]')].map(button => button.getAttribute('aria-label'));
        // neither of the one that is done nor of the one whose first day hasn't come
        expect(labels).toEqual(['Download JSON (.json): "Advance VAT return for 03/2026"', 'Download ELSTER (.xml): "Advance VAT return for 03/2026"']);

        getButton(root, 'Download ELSTER').click();
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(BookkeepingTestingUtilities.findRequest(requests, EXPORT_PATH)?.request.params.get('exporter')).toBe('elster');
        expect(saved.map(({ name }) => name)).toEqual(['vat-return-2026-03.xml']);
        expect(errors).toEqual([]);

        const failing: Record<string, FakeAnswer> = getAnswers([], { [`GET ${BOOKKEEPING_BASE_URL}/${EXPORT_PATH}`]: { status: 409, body: new Blob(['{}']) } });
        getButton(root, 'Download JSON').click();
        await BookkeepingTestingUtilities.settle(fixture, failing);
        expect([saved.length, errors.length, getButton(root, 'Download JSON').disabled]).toEqual([1, 1, false]);
    });

    test('should offer no file to who may not mark a return as done', async () => {
        const [, root] = await render(getAnswers([{ ...MARCH, exporters: VAT_RETURN_EXPORTERS, grantedActions: [] }]));
        expect(getTexts(root)).toHaveLength(1);
        expect(root.querySelector('button[aria-label^="Download"]')).toBeNull();
    });

    test('should offer to enter the values the returns ask for only to who may change the fiscal year', async () => {
        const answers: Record<string, FakeAnswer> = getAnswers([VAT_VALUES_OBLIGATION], {
            [`POST ${BOOKKEEPING_BASE_URL}/fiscal-years/${FISCAL_YEAR_IDS.year2026}/requirements`]: { status: 200, body: toJson(FISCAL_YEAR_REQUIREMENTS_2026) },
            [`GET ${BOOKKEEPING_BASE_URL}/posting-rule-sets`]: { status: 200, body: toJson([POSTING_RULE_SET_2026]) }
        });
        const [, reading] = await render(answers);
        expect(getTexts(reading)).toHaveLength(1);
        expect(reading.querySelector('button[aria-label^="Enter the values"]')).toBeNull();
        document.body.replaceChildren();
        TestBed.resetTestingModule();

        const [fixture, root] = await render(answers, { canManage: true });
        getButton(root, 'Enter the values').click();
        const dialog: HTMLElement = await waitForDialog();
        await BookkeepingTestingUtilities.settle(fixture, answers);
        expect(dialog.querySelector('ngx-entity-editor')).not.toBeNull();

        // what they ask for may be there now
        FormTestingUtilities.click(dialog, 'Cancel');
        const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers([MARCH]));
        expect(BookkeepingTestingUtilities.findRequest(requests, OBLIGATIONS_PATH)).toBeDefined();
        expect(getTexts(root)[0]).toContain('Advance VAT return for 03/2026');
    });

    test('should say that they couldn\'t be loaded', async () => {
        const [, root] = await render(getAnswers([], { [`GET ${BOOKKEEPING_BASE_URL}/${OBLIGATIONS_PATH}`]: { status: 500, body: {} } }));
        expect(root.querySelector('[role="alert"]')?.textContent).toBe('The books couldn\'t be loaded.');
    });
});