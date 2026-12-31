import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookkeepingService, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { FakeAnswer } from 'testing/http';
import { PopoverTestingUtilities } from 'testing/popover';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { InputTaxObjectDetailsModel, InputTaxObjectEnd, InputTaxObjectKind, VatMethod } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL, EXPENSE_IDS, INPUT_TAX_OBJECT_IDS, INPUT_TAX_OBJECTS, MACHINE_ASSET, MACHINE_INPUT_TAX, SERVERS_INPUT_TAX, SETTINGS, toJson, VAN_INPUT_TAX, VAT_SETTINGS } from '../fixtures/bookkeeping.fixtures';
import { InputTaxObjectsComponent } from './input-tax-objects.component';

const PATH: string = 'input-tax-objects';
const URL: string = `${BOOKKEEPING_BASE_URL}/${PATH}`;
const SETTINGS_REQUEST: string = `GET ${BOOKKEEPING_BASE_URL}/settings`;
const SAVE: string = 'Save';
const NAME: string = 'Name';
const USE: string = 'Use';
const TAX: string = 'VAT on the purchase';
const DEDUCTED: string = 'VAT you deducted';
const QUANTITY: string = 'How many';
const USED_SINCE: string = 'Used since';
const USEFUL_LIFE: string = 'Useful life in months';
const GONE_SINCE: string = 'Gone since';
const END: string = 'What happened to it';
const LEFT_QUANTITY: string = 'How many of them are gone';
const SERVERS: string = 'Servers to sell';

// how long a dialog may take to open: the first one loads the chunks of the dialog and of the fields of its form.
const DIALOG_TIMEOUT: number = 5000;

let errors: unknown[];

function getAnswers(objects: InputTaxObjectDetailsModel[] = INPUT_TAX_OBJECTS): Record<string, FakeAnswer> {
    return {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [SETTINGS_REQUEST]: { status: 200, body: toJson(VAT_SETTINGS) },
        [`GET ${URL}`]: { status: 200, body: toJson(objects) },
        [`POST ${URL}`]: { status: 201, body: toJson(SERVERS_INPUT_TAX) },
        ...Object.fromEntries(INPUT_TAX_OBJECTS.flatMap(object => [
            [`PUT ${URL}/${object.id}`, { status: 200, body: toJson(object) }],
            [`DELETE ${URL}/${object.id}`, { status: 204 }]
        ]))
    };
}

async function render(
    canManage: boolean = true,
    answers: Record<string, FakeAnswer> = getAnswers()
): Promise<[ComponentFixture<InputTaxObjectsComponent>, HTMLElement]> {
    const fixture: ComponentFixture<InputTaxObjectsComponent> = TestBed.createComponent(InputTaxObjectsComponent);
    fixture.componentRef.setInput('canManage', canManage);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    await BookkeepingTestingUtilities.settle(fixture, answers);
    return [fixture, root];
}

// the values of the rows, without the labels a phone shows before each.
function getRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-table tbody tr')].map(row => {
        const copy: Element = row.cloneNode(true) as Element;
        for (const label of copy.querySelectorAll('[aria-hidden="true"]')) {
            label.remove();
        }
        return BookkeepingTestingUtilities.getText(copy);
    });
}

// waits for a dialog to open, above the one given, with what it loads.
async function waitForDialog(
    fixture: ComponentFixture<InputTaxObjectsComponent>,
    content: string,
    below?: HTMLElement
): Promise<HTMLElement> {
    return await vi.waitFor(async () => {
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        const opened: HTMLElement | undefined = [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1);
        if (opened == undefined || opened === below || opened.querySelector(content) == undefined) {
            throw new Error('No dialog opened.');
        }
        return opened;
    }, DIALOG_TIMEOUT);
}

async function openRow(fixture: ComponentFixture<InputTaxObjectsComponent>, name: string): Promise<HTMLElement> {
    const row: Element | undefined = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ui-table tbody tr')]
        .find(candidate => candidate.textContent.includes(name));
    row?.querySelector<HTMLButtonElement>('td button')?.click();
    return await waitForDialog(fixture, 'form label');
}

async function openNew(fixture: ComponentFixture<InputTaxObjectsComponent>, root: HTMLElement): Promise<HTMLElement> {
    FormTestingUtilities.click(root, 'Add to the list');
    return await waitForDialog(fixture, 'form label');
}

// opens what is corrected of a row, by the menu at the heading of its dialog.
async function openCorrections(fixture: ComponentFixture<InputTaxObjectsComponent>, name: string): Promise<HTMLElement> {
    const dialog: HTMLElement = await openRow(fixture, name);
    [...dialog.querySelectorAll<HTMLButtonElement>('ui-menu-item button')]
        .find(button => button.textContent.trim() === 'What is corrected')
        ?.click();
    return await waitForDialog(fixture, 'p', dialog);
}

async function type(fixture: ComponentFixture<unknown>, dialog: HTMLElement, values: Record<string, string>): Promise<void> {
    for (const [label, text] of Object.entries(values)) {
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findLabelledInput(dialog, label), text);
    }
}

function getLabels(dialog: HTMLElement): string[] {
    return [...dialog.querySelectorAll('label')].map(label => label.textContent.replace('*', '').trim());
}

async function submit(fixture: ComponentFixture<unknown>, dialog: HTMLElement, label: string = SAVE): Promise<TestRequest | undefined> {
    FormTestingUtilities.click(dialog, label);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, getAnswers());
    return requests.find(({ request }) => request.method !== 'GET');
}

describe('InputTaxObjectsComponent', () => {
    let restoreDialogs: () => void;
    let restorePopovers: () => void;

    beforeEach(() => {
        errors = [];
        restoreDialogs = DialogTestingUtilities.addModalDialogs();
        restorePopovers = PopoverTestingUtilities.addPopovers();
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
                ErrorHandlerTestingUtilities.provideErrorList(errors)
            ]
        });
    });

    afterEach(() => {
        restoreDialogs();
        restorePopovers();
        document.body.replaceChildren();
    });

    test('shows what the books corrected so far, without what is still to come', async () => {
        const [, root] = await render();

        expect(getRows(root)).toEqual([
            'Milling machine Used more than once 1 02/28/2030 €253.33',
            'Servers to sell Used once 2 €0.00',
            'Van Used more than once 1 08/20/2026 05/31/2029 €3,515.00'
        ]);
    });

    test('says that nothing is on the list, and lets only those who may add to it', async () => {
        const [, root] = await render(false, getAnswers([]));

        expect(BookkeepingTestingUtilities.getText(root)).toContain('Nothing is on the list yet.');
        expect(BookkeepingTestingUtilities.getText(root)).not.toContain('Add to the list');
    });

    test('shows every correction, posted or still to come', async () => {
        const [fixture] = await render();
        const dialog: HTMLElement = await openCorrections(fixture, 'Milling machine');

        expect([...dialog.querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            '12/31/2026 2026 €253.33 In the books',
            '12/31/2027 2027 €380.00 To come, as things stand',
            '12/31/2028 2028 €380.00 To come, as things stand',
            '12/31/2029 2029 €380.00 To come, as things stand',
            '12/31/2030 2030 €63.33 To come, as things stand'
        ]);
    });

    test('says that nothing is corrected', async () => {
        const [fixture] = await render();

        expect(BookkeepingTestingUtilities.getText(await openCorrections(fixture, SERVERS)))
            .toContain('Nothing is corrected, as what was deducted fits what it is used for.');
    });

    test('adds something used more than once', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLElement = await openNew(fixture, root);
        await BookkeepingTestingUtilities.select(fixture, dialog, USE, 'Used more than once');

        expect(getLabels(dialog)).toEqual([NAME, USE, TAX, DEDUCTED, QUANTITY, USED_SINCE, USEFUL_LIFE, GONE_SINCE]);
        await type(fixture, dialog, {
            [NAME]: ' Camera ',
            [TAX]: '1235.55',
            [DEDUCTED]: '1235.55',
            [USED_SINCE]: '02/03/2026',
            [USEFUL_LIFE]: '36'
        });
        // the VAT is that of one, so how many there are is asked
        expect(await submit(fixture, dialog)).toBeUndefined();
        await type(fixture, dialog, { [QUANTITY]: '1' });

        expect((await submit(fixture, dialog))?.request.body).toEqual({
            name: 'Camera',
            kind: InputTaxObjectKind.LASTING,
            tax: '1235.55',
            deducted: '1235.55',
            quantity: 1,
            firstUsedOn: new Date('2026-02-03T00:00:00.000Z'),
            usefulLifeMonths: 36
        });
        expect(errors).toEqual([]);
    });

    test('sends nothing of what doesn\'t show any longer', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLElement = await openNew(fixture, root);
        await BookkeepingTestingUtilities.select(fixture, dialog, USE, 'Used more than once');
        await type(fixture, dialog, { [NAME]: 'Oil', [TAX]: '2000', [DEDUCTED]: '0', [QUANTITY]: '1', [USED_SINCE]: '02/03/2026', [USEFUL_LIFE]: '36' });
        await BookkeepingTestingUtilities.select(fixture, dialog, USE, 'Used once');

        expect(getLabels(dialog)).toEqual([NAME, USE, TAX, DEDUCTED, QUANTITY, GONE_SINCE]);
        expect((await submit(fixture, dialog))?.request.body).toEqual({
            name: 'Oil',
            kind: InputTaxObjectKind.SINGLE_USE,
            tax: '2000.00',
            deducted: '0.00',
            quantity: 1
        });
    });

    test('refuses more input tax than there was, and a first use after it was gone', async () => {
        const [fixture, root] = await render();
        const dialog: HTMLElement = await openNew(fixture, root);
        await BookkeepingTestingUtilities.select(fixture, dialog, USE, 'Used more than once');
        await type(fixture, dialog, { [NAME]: 'Camera', [TAX]: '1900', [DEDUCTED]: '1900.01', [QUANTITY]: '1', [USED_SINCE]: '02/03/2026' });
        expect(await submit(fixture, dialog)).toBeUndefined();

        await type(fixture, dialog, { [DEDUCTED]: '1900', [GONE_SINCE]: '02/02/2026' });
        // there is only one of it
        expect(getLabels(dialog)).not.toContain(LEFT_QUANTITY);
        await BookkeepingTestingUtilities.select(fixture, dialog, END, 'Sold');
        expect(await submit(fixture, dialog)).toBeUndefined();
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('This needs to be no later than the day it is gone.');

        // it can be used and sold on one day
        await type(fixture, dialog, { [GONE_SINCE]: '02/03/2026' });
        expect((await submit(fixture, dialog))?.request.body).toMatchObject({ end: InputTaxObjectEnd.SOLD });
    });

    test('says that something was given away', async () => {
        const [fixture] = await render();
        const dialog: HTMLElement = await openRow(fixture, SERVERS);
        await type(fixture, dialog, { [GONE_SINCE]: '09/01/2026' });
        await BookkeepingTestingUtilities.select(fixture, dialog, END, 'Given away or taken out for private use');
        expect((await submit(fixture, dialog))?.request.body).toMatchObject({ end: InputTaxObjectEnd.TAKEN_OUT, quantity: 2 });
    });

    test('says that some of several were sold, which the others stay on the list without', async () => {
        const [fixture] = await render();
        const dialog: HTMLElement = await openRow(fixture, SERVERS);
        expect(getLabels(dialog)).toEqual([NAME, USE, TAX, DEDUCTED, QUANTITY, GONE_SINCE]);

        await type(fixture, dialog, { [GONE_SINCE]: '09/01/2026' });
        expect(getLabels(dialog)).toEqual([NAME, USE, TAX, DEDUCTED, QUANTITY, GONE_SINCE, END, LEFT_QUANTITY]);
        await BookkeepingTestingUtilities.select(fixture, dialog, END, 'Sold');
        await type(fixture, dialog, { [LEFT_QUANTITY]: '3' });
        expect(await submit(fixture, dialog)).toBeUndefined();

        await type(fixture, dialog, { [LEFT_QUANTITY]: '1' });
        const saved: TestRequest | undefined = await submit(fixture, dialog);
        expect(saved?.request.url).toBe(`${URL}/${INPUT_TAX_OBJECT_IDS.servers}`);
        expect(saved?.request.body).toEqual({
            name: SERVERS,
            kind: InputTaxObjectKind.SINGLE_USE,
            expenseId: EXPENSE_IDS.recorded,
            tax: '1140.00',
            deducted: '0.00',
            quantity: 2,
            leftOn: new Date('2026-09-01T00:00:00.000Z'),
            end: InputTaxObjectEnd.SOLD,
            leftQuantity: 1
        });
    });

    test('takes back that something was sold', async () => {
        const [fixture] = await render();
        const dialog: HTMLElement = await openRow(fixture, 'Van');
        await type(fixture, dialog, { [GONE_SINCE]: '' });

        expect((await submit(fixture, dialog))?.request.body).toEqual({
            name: 'Van',
            kind: InputTaxObjectKind.LASTING,
            expenseId: EXPENSE_IDS.corrected,
            tax: '5700.00',
            deducted: '0.00',
            quantity: 1,
            firstUsedOn: new Date('2024-06-03T00:00:00.000Z')
        });
    });

    test('keeps what the register of the fixed assets says to it', async () => {
        const [fixture] = await render();
        const dialog: HTMLElement = await openRow(fixture, 'Milling machine');

        expect(getLabels(dialog)).toEqual([NAME, USE, TAX, DEDUCTED, USED_SINCE]);
        await type(fixture, dialog, { [DEDUCTED]: '100' });
        expect((await submit(fixture, dialog))?.request.body).toEqual({
            name: 'Milling machine',
            kind: InputTaxObjectKind.LASTING,
            fixedAssetId: MACHINE_ASSET.id,
            tax: '1900.00',
            deducted: '100.00',
            quantity: 1,
            firstUsedOn: new Date('2025-03-10T00:00:00.000Z')
        });
    });

    test('takes something off the list after asking', async () => {
        const [fixture] = await render();
        const dialog: HTMLElement = await openRow(fixture, 'Van');
        FormTestingUtilities.click(dialog, 'Delete');
        const question: HTMLElement = await waitForDialog(fixture, 'h2', dialog);

        expect(BookkeepingTestingUtilities.getText(question)).toContain('Take Van off the list?');
        expect(BookkeepingTestingUtilities.getText(question)).toContain('What the books corrected of its input tax is taken back.');
        const deleted: TestRequest | undefined = await submit(fixture, question, 'Delete');
        expect([deleted?.request.method, deleted?.request.url]).toEqual(['DELETE', `${URL}/${VAN_INPUT_TAX.id}`]);
    });

    test('loads again once something is added elsewhere, like by the answer to an open question', async () => {
        const [fixture, root] = await render(true, getAnswers([VAN_INPUT_TAX]));
        expect(getRows(root)).toHaveLength(1);

        const added: Promise<unknown> = TestBed.inject(BookkeepingService).deleteInputTaxObject(MACHINE_INPUT_TAX.id);
        await BookkeepingTestingUtilities.settle(fixture, getAnswers());
        await added;

        expect(getRows(root)).toHaveLength(3);
    });

    test('shows nothing until the books have a VAT method, and the list once one is chosen', async () => {
        const [fixture, root] = await render(true, { ...getAnswers(), [SETTINGS_REQUEST]: { status: 200, body: toJson(SETTINGS) } });
        expect(BookkeepingTestingUtilities.getText(root)).toBe('');

        const chosen: Promise<unknown> = TestBed.inject(BookkeepingService).updateVatMethod({
            method: VatMethod.INVOICED,
            validFrom: new Date('2026-01-01T00:00:00.000Z')
        });
        await BookkeepingTestingUtilities.settle(fixture, {
            ...getAnswers(),
            [`PATCH ${BOOKKEEPING_BASE_URL}/settings`]: { status: 200, body: toJson(VAT_SETTINGS) }
        });
        await chosen;

        expect(getRows(root)).toHaveLength(3);
    });

    test('says when the settings couldn\'t be loaded', async () => {
        const [, root] = await render(true, { ...getAnswers(), [SETTINGS_REQUEST]: { status: 503 } });

        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="alert"]'))).not.toBe('');
    });
});
