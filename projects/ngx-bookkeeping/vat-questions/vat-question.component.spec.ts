import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FixedAssetDetailsModel, InputTaxObjectDetailsModel, InputTaxObjectEnd, InputTaxObjectKind, VatQuestionModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, CORRECTION_EXPENSE, EXPENSE_IDS, GOODS_INPUT_TAX_PROPOSAL, INPUT_TAX_OBJECT_IDS, INPUT_TAX_OBJECTS, INPUT_TAX_QUESTIONS, MACHINE_ASSET, MACHINE_INPUT_TAX, MACHINE_INPUT_TAX_PROPOSAL, RECORDED_EXPENSE, REPLACED_EXPENSE, toJson, VAN_INPUT_TAX, VAT_SETTINGS } from '../fixtures/bookkeeping.fixtures';
import { VatQuestionsComponent } from './vat-questions.component';

const LIST: string = 'input-tax-objects';
const ADD: string = 'Add it to the list';
const CHANGE: string = 'Change it on the list';
const TAX: string = 'VAT on the purchase';
const DEDUCTED: string = 'VAT you deducted';
const END: string = 'What happened to it';
const OPEN_DIALOG: string = 'dialog[open]';
const MACHINE_BOUGHT: string = '2025-03-10T00:00:00.000Z';
const [ASSET_QUESTION, GOODS_QUESTION, VAN_QUESTION]: VatQuestionModel[] = INPUT_TAX_QUESTIONS;

// how long a dialog may take to open: the first one loads the chunks of the dialog and of the fields of its form.
const DIALOG_TIMEOUT: number = 5000;

let errors: unknown[];

// what the api answers for books with the question given, the bodies by their routes.
function getAnswers(question: VatQuestionModel | undefined, others: Record<string, unknown> = {}): Record<string, FakeAnswer> {
    const answers: Record<string, unknown> = {
        'GET settings': VAT_SETTINGS,
        'GET vat-questions': question == undefined ? [] : [question],
        [`GET expenses/${EXPENSE_IDS.recorded}`]: RECORDED_EXPENSE,
        [`GET expenses/${EXPENSE_IDS.corrected}`]: REPLACED_EXPENSE,
        [`GET expenses/${EXPENSE_IDS.correction}`]: CORRECTION_EXPENSE,
        [`GET fixed-assets/${MACHINE_ASSET.id}`]: MACHINE_ASSET,
        [`GET ${LIST}`]: INPUT_TAX_OBJECTS,
        [`GET ${LIST}/proposal?fixedAssetId=${MACHINE_ASSET.id}`]: MACHINE_INPUT_TAX_PROPOSAL,
        [`GET ${LIST}/proposal?expenseId=${EXPENSE_IDS.recorded}`]: GOODS_INPUT_TAX_PROPOSAL,
        [`GET ${LIST}/proposal?expenseId=${EXPENSE_IDS.corrected}`]: { ...GOODS_INPUT_TAX_PROPOSAL, tax: '5700', deducted: '0' },
        [`GET ${LIST}/proposal?expenseId=${EXPENSE_IDS.correction}`]: { ...GOODS_INPUT_TAX_PROPOSAL, tax: '5890', deducted: '190' },
        [`POST ${LIST}`]: MACHINE_INPUT_TAX,
        [`PUT ${LIST}/${INPUT_TAX_OBJECT_IDS.van}`]: VAN_INPUT_TAX,
        [`PUT ${LIST}/${INPUT_TAX_OBJECT_IDS.machine}`]: MACHINE_INPUT_TAX,
        ...others
    };
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        ...Object.fromEntries(Object.entries(answers).map(([route, body]) => {
            return [route.replace(' ', ` ${BOOKKEEPING_BASE_URL}/`), { status: 200, body: toJson(body) }];
        }))
    };
}

async function render(
    question: VatQuestionModel | undefined,
    canAnswer: boolean = true,
    canManageExpenses: boolean = false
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
    await BookkeepingTestingUtilities.settle(fixture, getAnswers(question));
    return [fixture, root];
}

// opens the form of the question, which loads what it starts with and its code only then.
async function open(
    question: VatQuestionModel | undefined,
    label: string,
    answers: Record<string, FakeAnswer> = getAnswers(question)
): Promise<[ComponentFixture<VatQuestionsComponent>, HTMLElement, HTMLElement]> {
    const [fixture, root] = await render(question);
    FormTestingUtilities.click(root, label);
    const dialog: HTMLElement = await vi.waitFor(async () => {
        await BookkeepingTestingUtilities.settle(fixture, answers);
        const element: HTMLElement | null = document.querySelector(OPEN_DIALOG);
        if (element?.querySelector('form label') == undefined) {
            throw new Error('The form is not open.');
        }
        return element;
    }, DIALOG_TIMEOUT);
    return [fixture, root, dialog];
}

async function type(fixture: ComponentFixture<unknown>, dialog: HTMLElement, label: string, text: string): Promise<void> {
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, label), text);
}

function getValue(dialog: HTMLElement, label: string): string | undefined {
    return FormTestingUtilities.findLabelledInput(dialog, label)?.value;
}

function getLabels(dialog: HTMLElement): string[] {
    return [...dialog.querySelectorAll('label')].map(label => label.textContent.replace('*', '').trim());
}

async function submit(fixture: ComponentFixture<unknown>, dialog: HTMLElement, label: string, path: string): Promise<unknown> {
    FormTestingUtilities.click(dialog, label);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers(undefined));
    return BookkeepingTestingUtilities.findRequest(requests.filter(({ request }) => request.method !== 'GET'), path)?.request.body;
}

describe('VatQuestionComponent', () => {
    let restoreDialogs: () => void;

    beforeEach(() => {
        errors = [];
        restoreDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        restoreDialogs();
        document.body.replaceChildren();
    });

    test('adds a fixed asset to the input tax to correct, with what the books know of it', async () => {
        const [fixture, root, dialog] = await open(ASSET_QUESTION, ADD);

        expect(BookkeepingTestingUtilities.getText(dialog)).toContain(ASSET_QUESTION?.message);
        // its register says how many it is, for how long it can be used and when it left
        expect(getLabels(dialog)).toEqual(['Name', 'Use', TAX, DEDUCTED, 'Used since']);
        expect(getValue(dialog, 'Name')).toBe('Milling machine');
        // the books don't hold its VAT, which nothing may hide
        expect(getValue(dialog, TAX)).toBe('');
        expect(getValue(dialog, DEDUCTED)).toBe('');

        await type(fixture, dialog, TAX, '1900');
        await type(fixture, dialog, DEDUCTED, '0');
        expect(await submit(fixture, dialog, ADD, LIST)).toEqual({
            name: 'Milling machine',
            kind: InputTaxObjectKind.LASTING,
            fixedAssetId: MACHINE_ASSET.id,
            tax: '1900.00',
            deducted: '0.00',
            quantity: 1,
            firstUsedOn: new Date(MACHINE_BOUGHT)
        });
        expect(document.querySelector(OPEN_DIALOG)).toBeNull();
        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('The answer was saved.');
        expect(root.querySelectorAll('ngx-vat-question')).toHaveLength(0);
        expect(errors).toEqual([]);
    });

    test('asks how a fixed asset left that was disposed of since', async () => {
        const disposed: FixedAssetDetailsModel = { ...MACHINE_ASSET, disposalDate: new Date('2026-08-20T00:00:00.000Z') };
        const answers: Record<string, FakeAnswer> = getAnswers(ASSET_QUESTION, { [`GET fixed-assets/${MACHINE_ASSET.id}`]: disposed });
        const [fixture, , dialog] = await open(ASSET_QUESTION, ADD, answers);
        await type(fixture, dialog, TAX, '1900');
        await type(fixture, dialog, DEDUCTED, '0');

        expect(await submit(fixture, dialog, ADD, LIST)).toBeUndefined();

        await BookkeepingTestingUtilities.select(fixture, dialog, END, 'Can\'t be used any longer');
        // the day itself stays in the register
        expect(await submit(fixture, dialog, ADD, LIST)).toEqual({
            name: 'Milling machine',
            kind: InputTaxObjectKind.LASTING,
            fixedAssetId: MACHINE_ASSET.id,
            tax: '1900.00',
            deducted: '0.00',
            quantity: 1,
            firstUsedOn: new Date(MACHINE_BOUGHT),
            end: InputTaxObjectEnd.UNUSABLE
        });
    });

    test('adds goods with the expense they were bought with', async () => {
        const [fixture, , dialog] = await open(GOODS_QUESTION, ADD);

        expect(getLabels(dialog)).toEqual(['Name', 'Use', TAX, DEDUCTED, 'How many', 'Gone since']);
        // the expense doesn't say how many they are, and each counts for itself
        expect([getValue(dialog, 'How many'), await submit(fixture, dialog, ADD, LIST)]).toEqual(['', undefined]);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, 'How many'), '2');
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, TAX), '1140');
        expect(await submit(fixture, dialog, ADD, LIST)).toEqual({
            name: 'Sample Stationery Inc., SS-118',
            kind: InputTaxObjectKind.SINGLE_USE,
            expenseId: EXPENSE_IDS.recorded,
            tax: '1140.00',
            deducted: '0.00',
            quantity: 2
        });
    });

    test('changes what was bought with an expense corrected since to the new one, without a change of the user', async () => {
        const [fixture, , dialog] = await open(VAN_QUESTION, CHANGE);

        expect(BookkeepingTestingUtilities.getText(dialog.querySelector('h2'))).toBe('Input tax of Van');
        // the whole VAT of the old expense, so the whole of the new one
        expect(getValue(dialog, TAX)).toBe('5890');
        expect(await submit(fixture, dialog, CHANGE, `${LIST}/${INPUT_TAX_OBJECT_IDS.van}`)).toEqual({
            name: 'Van',
            kind: InputTaxObjectKind.LASTING,
            expenseId: EXPENSE_IDS.correction,
            tax: '5890.00',
            deducted: '190.00',
            quantity: 1,
            firstUsedOn: new Date('2024-06-03T00:00:00.000Z'),
            leftOn: new Date('2026-08-20T00:00:00.000Z'),
            end: InputTaxObjectEnd.SOLD
        });
    });

    test.each<[string, Partial<InputTaxObjectDetailsModel>]>([
        ['one of several bought with it', { tax: '2850' }],
        ['several', { quantity: 2 }]
    ])('leaves the VAT of %s to the user', async (_, changes) => {
        const van: InputTaxObjectDetailsModel = { ...VAN_INPUT_TAX, ...changes };
        const [fixture, , dialog] = await open(VAN_QUESTION, CHANGE, getAnswers(VAN_QUESTION, { [`GET ${LIST}`]: [van] }));

        expect(await submit(fixture, dialog, CHANGE, `${LIST}/${INPUT_TAX_OBJECT_IDS.van}`)).toMatchObject({
            expenseId: EXPENSE_IDS.correction,
            tax: `${van.tax}.00`,
            deducted: '0.00'
        });
    });

    test('asks how something on the list left once its register says that it did', async () => {
        const question: VatQuestionModel | undefined = ASSET_QUESTION == undefined
            ? undefined
            : { ...ASSET_QUESTION, inputTaxObjectId: INPUT_TAX_OBJECT_IDS.machine };
        const gone: InputTaxObjectDetailsModel = { ...MACHINE_INPUT_TAX, goneOn: new Date('2026-08-20T00:00:00.000Z') };
        const [fixture, , dialog] = await open(question, CHANGE, getAnswers(question, { [`GET ${LIST}`]: [gone] }));

        await BookkeepingTestingUtilities.select(fixture, dialog, END, 'Sold');
        expect(await submit(fixture, dialog, CHANGE, `${LIST}/${INPUT_TAX_OBJECT_IDS.machine}`)).toMatchObject({
            fixedAssetId: MACHINE_ASSET.id,
            end: InputTaxObjectEnd.SOLD
        });
    });

    test.each<[string, boolean, boolean, number]>([
        ['those who may post', true, false, 1],
        ['not to those who may only manage expenses', false, true, 0]
    ])('leaves the input tax of an expense to %s', async (_, canAnswer, canManageExpenses, amount) => {
        const [, root] = await render(GOODS_QUESTION, canAnswer, canManageExpenses);

        expect(root.querySelectorAll('ngx-vat-question button')).toHaveLength(amount);
    });

    test('opens nothing when the api can\'t say what the books know', async () => {
        const [fixture, root] = await render(ASSET_QUESTION);
        FormTestingUtilities.click(root, ADD);
        await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers(ASSET_QUESTION),
            [`GET ${BOOKKEEPING_BASE_URL}/${LIST}/proposal?fixedAssetId=${MACHINE_ASSET.id}`]: { status: 503 }
        });

        expect(errors).toHaveLength(1);
        expect(document.querySelector(OPEN_DIALOG)).toBeNull();
        expect(root.querySelector('ngx-vat-question button')?.getAttribute('aria-busy')).not.toBe('true');
    });
});
