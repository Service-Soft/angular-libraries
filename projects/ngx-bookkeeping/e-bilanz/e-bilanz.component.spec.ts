import { HttpRequest } from '@angular/common/http';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EBilanzConfigChanges } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { EBilanzAccountingStandard, EBilanzAccountingStandardProposalModel, EBilanzFilingKind } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, FISCAL_YEAR_IDS } from '../fixtures/bookkeeping.fixtures';
import { DEPRECIATION_COLUMN, OFFICE_EQUIPMENT_POSITION, TRANSIT_POSITION } from '../fixtures/e-bilanz.fixtures';
import { FakeEBilanzBackendOptions } from '../fixtures/fake-e-bilanz-backend-options.model';
import { FakeEBilanzBackend } from '../fixtures/fake-e-bilanz-backend.model';
import { EBilanzComponent } from './e-bilanz.component';

@Component({
    selector: 'ngx-host',
    templateUrl: './e-bilanz.component.spec.html',
    imports: [EBilanzComponent]
})
class HostComponent {
    readonly fiscalYearId: string = FISCAL_YEAR_IDS.year2025;
    readonly canPrepare: WritableSignal<boolean> = signal(true);
    readonly canTransmit: WritableSignal<boolean> = signal(true);
    readonly canManage: WritableSignal<boolean> = signal(true);
}

@Component({
    selector: 'ngx-configured-host',
    template: '<ngx-e-bilanz [closedFiscalYearId]="fiscalYearId" />',
    imports: [EBilanzComponent]
})
class ConfiguredHostComponent {
    readonly fiscalYearId: string = FISCAL_YEAR_IDS.year2025;
}

@Component({
    selector: 'ngx-filed-host',
    template: '<ngx-e-bilanz [closedFiscalYearId]="fiscalYearId" canPrepare canTransmit canManage (filed)="filings.set(filings() + 1)" />',
    imports: [EBilanzComponent]
})
class FiledHostComponent {
    readonly fiscalYearId: string = FISCAL_YEAR_IDS.year2025;
    readonly filings: WritableSignal<number> = signal(0);
}

const UNIFIED: string = 'The commercial balance sheet, which is the tax balance sheet as well (Einheitsbilanz)';
const TAX: string = 'A tax balance sheet of its own (Steuerbilanz)';
const COMMERCIAL: string = 'The commercial balance sheet with its reconciliation to the tax balance sheet (Handelsbilanz mit Überleitungsrechnung)';
const COMMERCIAL_PROPOSAL: EBilanzAccountingStandardProposalModel = {
    accountingStandard: EBilanzAccountingStandard.COMMERCIAL,
    // eslint-disable-next-line unicorn/no-null -- the api answers null for a proposal no earlier filing states
    fiscalYearId: null
};
const NO_TRANSMITTER: string = 'Sending isn\'t set up in this app. Download the file, file it with another program and mark it as filed here. '
    + 'To send from here, ask your administrator to set up sending.';
const CERTIFICATE_STEP: string = 'ELSTER certificate';
const NO_CERTIFICATE_FOR_OTHERS: string = 'No certificate is uploaded. Someone who may manage the E-Bilanz uploads it.';
const DETAILS_MISSING: string = 'Choose the balance sheet in the details first, and for a correction what it corrects.';
// the list of the steps of the E-Bilanz, not of the steps of sending it inside its last one
const STEPS_LIST: string = 'ngx-e-bilanz-steps > ui-stepper > ol';
const SHOWN_STEP: string = 'ngx-e-bilanz-steps > ui-stepper > ui-stepper-panel > :not([hidden], ng-container)';
const TEST_OUTDATED: string = 'Needs a new test: the details or the books changed since the last one';
// what the api answers as the reason, which names what a developer sets up
const TECHNICAL_REASONS: string[] = ['EBilanzTransmitterInterface', 'E_BILANZ_TRANSMITTER_DI_VARIANT', 'The ELSTER certificate of the company and its PIN need'];
const STATE_URL: string = `/api/e-bilanz/fiscal-years/${FISCAL_YEAR_IDS.year2025}`;
const STEPS: string[] = ['Details', 'Review', 'Send or file by hand'];
// the figures the books don't hold, which the stages of the fake backend after preparing it name
const FIGURES: unknown[] = [{ position: OFFICE_EQUIPMENT_POSITION, values: [{ column: DEPRECIATION_COLUMN, amount: '200.00' }] }];

let backend: FakeEBilanzBackend;

/**
 * Renders the E-Bilanz against a fake backend.
 * @param options - How the backend answers.
 * @param config - The config of the E-Bilanz beside its url.
 * @param host - The component rendering it.
 * @returns The fixture and its element.
 */
async function render(
    options: FakeEBilanzBackendOptions = {},
    config: EBilanzConfigChanges = {},
    host: typeof HostComponent | typeof ConfiguredHostComponent | typeof FiledHostComponent = HostComponent
): Promise<[ComponentFixture<unknown>, HTMLElement]> {
    backend = new FakeEBilanzBackend(options);
    TestBed.configureTestingModule({ providers: BookkeepingTestingUtilities.getEBilanzProviders(backend, config) });
    const fixture: ComponentFixture<unknown> = TestBed.createComponent(host);
    // the focus is only followed in the document
    document.body.append(fixture.nativeElement as HTMLElement);
    await BookkeepingTestingUtilities.renderAnswered(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getHost(fixture: ComponentFixture<unknown>): HostComponent {
    if (!(fixture.componentInstance instanceof HostComponent)) {
        throw new TypeError('The E-Bilanz isn\'t rendered by the HostComponent.');
    }
    return fixture.componentInstance;
}

function getElement(root: ParentNode, selector: string): HTMLElement {
    const element: HTMLElement | null = root.querySelector(selector);
    if (element == undefined) {
        throw new Error(`There is no ${selector}.`);
    }
    return element;
}

function findButton(root: ParentNode, text: string): HTMLButtonElement {
    const button: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(candidate => candidate.textContent.trim() === text);
    if (button == undefined) {
        throw new Error(`There is no button "${text}".`);
    }
    return button;
}

function findButtonTexts(root: ParentNode): string[] {
    return [...root.querySelectorAll('button')].map(button => button.textContent.trim());
}

// the text that describes a button, like why it is disabled.
function getDescription(button: HTMLButtonElement): string {
    const ids: string[] = button.getAttribute('aria-describedby')?.split(' ') ?? [];
    return ids.map(id => BookkeepingTestingUtilities.getText(document.getElementById(id))).join(' ');
}

function findRequests(method: string, path: string): HttpRequest<unknown>[] {
    return backend.requests.filter(request => request.method === method && request.url === `${STATE_URL}/${path}`);
}

// what was sent that changes something or sends the E-Bilanz: everything but reading, which a preview does as well.
function findSent(): string[] {
    return backend.requests
        .filter(request => request.method !== 'GET' && request.url !== `${STATE_URL}/preview`)
        .map(request => `${request.method} ${request.url}`);
}

async function click(fixture: ComponentFixture<unknown>, root: ParentNode, text: string): Promise<void> {
    FormTestingUtilities.click(root, text);
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

// the name of the current step, or an empty string once every step is done.
function getStep(root: HTMLElement): string {
    const step: Element | null = root.querySelector(`${STEPS_LIST} > li[aria-current="step"]`);
    return BookkeepingTestingUtilities.getText(step).replace(/^\d+ /, '');
}

function getDoneSteps(root: HTMLElement): string[] {
    return [...root.querySelectorAll(`${STEPS_LIST} > li`)]
        .map(step => BookkeepingTestingUtilities.getText(step))
        .filter(text => text.endsWith(' completed'))
        .map(text => text.replace(' completed', ''));
}

// the content of the current step of the E-Bilanz: its form, or for the last one, which has none, its content.
function getShownStep(root: HTMLElement): HTMLElement {
    return getElement(root, SHOWN_STEP);
}

// the step of sending that shows, in the stepper inside the step of filing.
function getSendStep(root: HTMLElement): string {
    const step: Element | null = getElement(root, 'ngx-e-bilanz-filing').querySelector('ui-stepper li[aria-current="step"] ui-stepper-header');
    return BookkeepingTestingUtilities.getText(step).replace(/^\d+ /, '');
}

// the names of the steps of sending the user may go to.
function findSendStepButtons(root: HTMLElement): string[] {
    return [...getElement(root, 'ngx-e-bilanz-filing').querySelectorAll('ui-stepper-header button')]
        .map(button => BookkeepingTestingUtilities.getText(button).replace(/^\d+ /, ''));
}

// goes to a step of sending by its name.
async function clickSendStep(fixture: ComponentFixture<unknown>, root: HTMLElement, name: string): Promise<void> {
    [...getElement(root, 'ngx-e-bilanz-filing').querySelectorAll<HTMLButtonElement>('ui-stepper-header button')]
        .find(button => BookkeepingTestingUtilities.getText(button).replace(/^\d+ /, '') === name)
        ?.click();
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

// goes on with the button of the current step until the step shows, or back to it by its name once it is done.
async function goToStep(fixture: ComponentFixture<unknown>, root: HTMLElement, label: string): Promise<void> {
    const done: HTMLButtonElement | undefined = [...root.querySelectorAll<HTMLButtonElement>(`${STEPS_LIST} > li button`)]
        .find(button => BookkeepingTestingUtilities.getText(button) === `${label} completed`);
    done?.click();
    await BookkeepingTestingUtilities.renderAnswered(fixture);
    for (let attempt: number = 0; attempt < STEPS.length && getStep(root) !== label; attempt++) {
        await click(fixture, getShownStep(root), 'Next');
    }
    expect(getStep(root)).toBe(label);
}

// what the E-Bilanz says above its steps once a request was answered, which takes the focus.
function getMessage(root: HTMLElement): HTMLElement {
    return getElement(root, 'ngx-e-bilanz-steps div[tabindex="-1"]');
}

// what the E-Bilanz says above its steps about how far it is filed, like that the books changed since it was prepared.
function getNotice(root: HTMLElement): string {
    return BookkeepingTestingUtilities.getText(root.querySelector('ngx-e-bilanz-notices ui-callout'));
}

function getRecords(root: HTMLElement): string[] {
    return [...getElement(root, 'ngx-e-bilanz-filings').querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row));
}

// the balance sheet the details state, as the select shows it.
function getAccountingStandard(root: HTMLElement): string {
    return BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-preparation [role="combobox"]'));
}

// the balance sheets the select of the details offers, read from its list like a user does, which it closes again.
async function resolveAccountingStandardOptions(fixture: ComponentFixture<unknown>, root: HTMLElement): Promise<string[]> {
    const combobox: HTMLElement = getElement(root, 'ngx-e-bilanz-preparation [role="combobox"]');
    combobox.click();
    await BookkeepingTestingUtilities.render(fixture);
    const options: string[] = [...document.querySelectorAll<HTMLElement>('[role="option"]')].map(option => option.textContent.trim());
    combobox.click();
    await BookkeepingTestingUtilities.render(fixture);
    return options;
}

// chooses the balance sheet in the details, and waits for the preview of them.
async function chooseAccountingStandard(fixture: ComponentFixture<unknown>, root: HTMLElement, option: string): Promise<void> {
    await BookkeepingTestingUtilities.select(fixture, getElement(root, 'ngx-e-bilanz-preparation'), 'Balance sheet', option);
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

// the dialog opened last, above the one given.
async function findDialog(above?: HTMLDialogElement): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (opened == undefined || opened === above) {
            throw new Error('No dialog is open.');
        }
        return opened;
    });
}

function getFindings(root: HTMLElement): string[] {
    return [...getShownStep(root).querySelectorAll('ngx-e-bilanz-findings li')].map(item => BookkeepingTestingUtilities.getText(item));
}

function findFindingLinks(root: HTMLElement): HTMLAnchorElement[] {
    return [...getShownStep(root).querySelectorAll<HTMLAnchorElement>('ngx-e-bilanz-findings a')];
}

function findFindingLink(root: HTMLElement, subject: string): HTMLAnchorElement {
    const link: HTMLAnchorElement | undefined = findFindingLinks(root).find(candidate => candidate.textContent.trim() === subject);
    if (link == undefined) {
        throw new Error(`There is no finding linked to "${subject}".`);
    }
    return link;
}

async function attachFile(fixture: ComponentFixture<unknown>, root: ParentNode, file: File): Promise<void> {
    const input: HTMLInputElement | null = root.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input?.dispatchEvent(new Event('change'));
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

// chooses the certificate in its form and types its PIN, which only shows for a chosen file.
async function enterCertificate(fixture: ComponentFixture<unknown>, certificate: HTMLElement, file: File, pin: string): Promise<HTMLInputElement> {
    await attachFile(fixture, certificate, file);
    const input: HTMLInputElement = await findFormInput(certificate, 'pin');
    await BookkeepingTestingUtilities.type(fixture, input, pin);
    return input;
}

// the day the dialog of a filing by hand says it was filed, before today, 03/02/2026
async function enterFiledOn(fixture: ComponentFixture<unknown>, dialog: HTMLDialogElement): Promise<void> {
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(dialog, 'filedOn'), '03/01/2026');
}

// maps the account money in transit, which the E-Bilanz 2025 that isn't prepared needs, to a position of its own, in
// the dialog its button opens.
async function mapTransit(fixture: ComponentFixture<unknown>, root: HTMLElement): Promise<HTMLElement> {
    const mappings: HTMLElement = getElement(root, 'ngx-e-bilanz-account-mappings');
    await click(fixture, mappings, 'Map');
    const dialog: HTMLDialogElement = await findDialog();
    await BookkeepingTestingUtilities.type(fixture, await findFormInput(dialog, 'position'), TRANSIT_POSITION);
    await submitDialog(fixture, dialog);
    return mappings;
}

// the input of a field of a form, like the one of a dialog, once the form and its options are loaded.
async function findFormInput(root: ParentNode, name: string): Promise<HTMLInputElement> {
    return await vi.waitFor(async () => {
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        const input: HTMLInputElement | null = FormTestingUtilities.findInput(root, name);
        if (input == undefined) {
            throw new Error('The form isn\'t loaded yet.');
        }
        return input;
    }, { timeout: 5000, interval: 50 });
}

// saves the form of a dialog, and waits for the dialog to close.
async function submitDialog(fixture: ComponentFixture<unknown>, dialog: HTMLDialogElement): Promise<void> {
    dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await vi.waitFor(async () => {
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        expect(dialog.open).toBe(false);
    }, { timeout: 5000, interval: 50 });
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

// enters the depreciation of the office equipment, which the books don't hold, in the details.
async function enterDepreciation(fixture: ComponentFixture<unknown>, root: HTMLElement): Promise<void> {
    const preparation: HTMLElement = getElement(root, 'ngx-e-bilanz-preparation');
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(preparation, `${OFFICE_EQUIPMENT_POSITION}:${DEPRECIATION_COLUMN}`), '200');
}

// jsdom has no object urls, which saving a file in the browser takes, and doesn't follow links.
function stubDownloads(): string[] {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:export'), revokeObjectURL: vi.fn() }));
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function(this: HTMLAnchorElement) {
        saved.push(this.download);
    });
    return saved;
}

// the api sends in the background, and the fake answers after a few seconds, like the polling of the E-Bilanz. Timers
// are faked and run on with the real time, so rendering waits as it does without them.
function useFakeTimers(): void {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout'] });
}

// lets the time pass, like while the user waits for the result of a transmission.
async function wait(fixture: ComponentFixture<unknown>, milliseconds: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(milliseconds);
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

// the requests that loaded the E-Bilanz of the fiscal year.
function findStateRequests(): HttpRequest<unknown>[] {
    return backend.requests.filter(request => request.method === 'GET' && request.url === STATE_URL);
}

describe('EBilanzComponent', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
        for (const element of document.querySelectorAll('ui-dialog, ngx-host, ngx-configured-host, ngx-filed-host')) {
            element.remove();
        }
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    test('shows the E-Bilanz of the closed fiscal year, which is not prepared, with its deadline, its steps and its records', async () => {
        const [, root] = await render();

        expect(root.querySelector('ui-heading.text-headline')?.textContent.trim()).toBe('E-Bilanz 2025');
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Not prepared');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe('To be filed by 07/31/2026');
        expect(root.querySelector('[role="tablist"]:not(ngx-e-bilanz-content *)')).toBeNull();
        expect([...root.querySelectorAll('ui-stepper ol[aria-label] > li')].map(step => BookkeepingTestingUtilities.getText(step)))
            .toEqual(['1 Details', '2 Review', '3 Send or file by hand']);
        expect(getStep(root)).toBe('Details');
        expect(getShownStep(root).querySelector('h3')?.textContent.trim()).toBe('Details');
        expect(BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-filings'))).toContain('Nothing was prepared or filed yet.');
    });

    test('proposes the Einheitsbilanz while no earlier E-Bilanz was filed, says why, and previews it without being asked', async () => {
        const [fixture, root] = await render();
        const preparation: HTMLElement = getElement(root, 'ngx-e-bilanz-preparation');

        expect(getAccountingStandard(root)).toBe(UNIFIED);
        // the commercial balance sheet needs a reconciliation, which the api refuses for books it states as they are
        expect(await resolveAccountingStandardOptions(fixture, root)).toEqual([UNIFIED, TAX]);
        expect(BookkeepingTestingUtilities.getText(preparation)).toContain('Proposed, as the books hold no tax adjustments: their balance sheet is '
            + 'the commercial one, which the Einheitsbilanz states as the tax one as well.');
        expect(findRequests('POST', 'preview').map(request => request.body)).toEqual([{ accountingStandard: 'unified', fixedAssets: [] }]);
        expect(findSent()).toEqual([]);
    });

    test('proposes the balance sheet the api names, with the fiscal year it was filed for', async () => {
        // the fixtures have no fiscal year before 2025: the view names whichever the api gives
        const [, root] = await render({ accountingStandardProposal: { accountingStandard: EBilanzAccountingStandard.TAX, fiscalYearId: FISCAL_YEAR_IDS.year2026 } });

        expect(getAccountingStandard(root)).toBe(TAX);
        expect(BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-preparation'))).toContain('Proposed as filed for 2026.');
        expect(findRequests('POST', 'preview').map(request => request.body)).toEqual([{ accountingStandard: 'tax', fixedAssets: [] }]);
    });

    test('offers only the commercial balance sheet the api proposes for books the tax balance sheet states otherwise, and says why', async () => {
        const [fixture, root] = await render({ accountingStandardProposal: COMMERCIAL_PROPOSAL });
        const text: string = BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-preparation'));

        expect(getAccountingStandard(root)).toBe(COMMERCIAL);
        expect(await resolveAccountingStandardOptions(fixture, root)).toEqual([COMMERCIAL]);
        expect(text).toContain('The tax balance sheet states the books otherwise, like the pension provisions, so the E-Bilanz states the commercial '
            + 'balance sheet with its reconciliation to the tax balance sheet, the only one the tax administration takes for them.');
        expect(text).not.toContain('Proposed');
        expect(findRequests('POST', 'preview').map(request => request.body)).toEqual([{ accountingStandard: 'commercial', fixedAssets: [] }]);
    });

    test('takes the commercial balance sheet the api proposes over the Einheitsbilanz prepared before the books needed it', async () => {
        // prepared as an Einheitsbilanz, and a pension provision valued by § 6a EStG since
        const [fixture, root] = await render({ stage: 'prepared', accountingStandardProposal: COMMERCIAL_PROPOSAL });
        await goToStep(fixture, root, 'Details');

        expect(getAccountingStandard(root)).toBe(COMMERCIAL);
        expect(await resolveAccountingStandardOptions(fixture, root)).toEqual([COMMERCIAL]);
    });

    test('has no balance sheet with an api that proposes none: the preview and the review wait until the user chose one', async () => {
        const [fixture, root] = await render({
            // eslint-disable-next-line unicorn/no-null -- the api answers null for a value it has none of
            accountingStandardProposal: null
        });
        const preparation: HTMLElement = getElement(root, 'ngx-e-bilanz-preparation');
        expect(BookkeepingTestingUtilities.getText(preparation)).not.toContain('Proposed');

        await click(fixture, getShownStep(root), 'Next');
        expect(findRequests('POST', 'preview')).toEqual([]);
        expect(getStep(root)).toBe('Details');
        expect(BookkeepingTestingUtilities.getText(getShownStep(root))).toContain('This field is required.');
        // the review says what it waits for as well
        expect(BookkeepingTestingUtilities.getText(root.querySelectorAll('ui-stepper ui-form')[1])).toContain(DETAILS_MISSING);

        await chooseAccountingStandard(fixture, root, UNIFIED);
        expect(findRequests('POST', 'preview')).toHaveLength(1);
        // chosen, the proposal says nothing about where it came from
        expect(BookkeepingTestingUtilities.getText(preparation)).not.toContain('Proposed');
        await click(fixture, getShownStep(root), 'Next');
        expect(getStep(root)).toBe('Review');
    });

    test('reviews the findings of the preview, each naming its position and linking to it, and goes on to filing only without one', async () => {
        const [fixture, root] = await render();

        await goToStep(fixture, root, 'Review');

        expect(getFindings(root)).toEqual([
            '1360 The account 1360 Money in transit has a balance and needs a position of the taxonomy 6.9 of the E-Bilanz: a mapping of its '
            + 'own, or a statement position the taxonomy maps.',
            'Bilanzsumme, Summe Aktiva (bs.ass) The balance sheet needs to balance: bs.ass states 13200 and bs.eqLiab states 13450.',
            `Büroeinrichtung (${OFFICE_EQUIPMENT_POSITION}) The statement of changes in fixed assets of ${OFFICE_EQUIPMENT_POSITION} states the `
            + 'book value 2000 at the end of the year, all, and needs to equal the balance sheet, 1800: name the figures the books do not hold, '
            + 'such as the depreciation of the year.',
            'Anlagevermögen (bs.ass.fixAss) The statement of changes in fixed assets of bs.ass.fixAss states the book value 2000 at the end of '
            + 'the year, all, and needs to equal the balance sheet, 1800: name the figures the books do not hold of the positions below it.'
        ]);
        // each links to what lets the user change it: the account to map, which shows with the details, the row of a position,
        // the figures of a row
        const targets: (HTMLElement | null)[] = findFindingLinks(root).map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))));
        expect(targets.map(target => target?.closest('ngx-e-bilanz-account-mappings, ngx-e-bilanz-content, ngx-e-bilanz-preparation')?.localName))
            .toEqual([undefined, 'ngx-e-bilanz-content', 'ngx-e-bilanz-preparation', 'ngx-e-bilanz-content']);
        expect(targets[2]?.localName).toBe('fieldset');

        // going on is refused, and the focus moves to the findings, which say why, at the top of the review
        await click(fixture, getShownStep(root), 'Next');
        expect(getStep(root)).toBe('Review');
        expect(document.activeElement?.localName).toBe('ngx-e-bilanz-findings');
        expect(BookkeepingTestingUtilities.getText(getMessage(root))).toBe('');
        expect(findSent()).toEqual([]);
    });

    test('shows what is below a position stating an amount other than 0, and shows and hides it on its button', async () => {
        const [fixture, root] = await render();
        await goToStep(fixture, root, 'Review');
        const table: Element | undefined = root.querySelectorAll('ngx-e-bilanz-content table')[0];
        // the row of a position by its name, or of an account by its number and name
        const findRow: (name: string) => HTMLTableRowElement | undefined = name => [...table?.querySelectorAll<HTMLTableRowElement>('tbody tr') ?? []]
            .find(row => (row.querySelector('th span.block') ?? row.querySelector('th'))?.textContent.trim() === name);
        const toggle: (name: string) => HTMLButtonElement | null | undefined = name => findRow(name)?.querySelector('button');

        expect(toggle('bs.ass.fixAss.tan')?.getAttribute('aria-expanded')).toBe('true');
        expect(toggle('bs.ass.fixAss.tan')?.textContent).toContain('Sachanlagen');
        expect(findRow('0420 Office equipment')).toBeDefined();
        // nothing is below the intangible assets, which are NIL
        expect(findRow('bs.ass.fixAss.intan')).toBeDefined();
        expect(toggle('bs.ass.fixAss.intan')).toBeNull();

        toggle('bs.ass.fixAss.tan')?.click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(toggle('bs.ass.fixAss.tan')?.getAttribute('aria-expanded')).toBe('false');
        expect(findRow(OFFICE_EQUIPMENT_POSITION)).toBeUndefined();
        expect(findRow('0420 Office equipment')).toBeUndefined();

        // a finding about a hidden row shows it, and moves the focus to it
        toggle('bs.ass')?.click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(findRow('bs.ass.fixAss')).toBeUndefined();
        findFindingLink(root, 'Anlagevermögen').click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(document.activeElement).toBe(findRow('bs.ass.fixAss'));
    });

    test('opens the step or the tab of the element a finding links to, and moves the focus to it', async () => {
        const [fixture, root] = await render();
        await goToStep(fixture, root, 'Review');

        // the account to map shows below the details
        await click(fixture, getShownStep(root), '1360');
        expect(getStep(root)).toBe('Details');
        expect(document.activeElement?.textContent).toContain('1360 Money in transit');
        expect(getElement(root, 'ngx-e-bilanz-account-mappings').contains(document.activeElement)).toBe(true);

        // the row of a position is in its tab of the content of the review
        await goToStep(fixture, root, 'Review');
        findFindingLink(root, 'Bilanzsumme, Summe Aktiva').click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(getStep(root)).toBe('Review');
        expect(root.querySelector('ngx-e-bilanz-content [role="tab"][aria-selected="true"]')?.textContent.trim()).toBe('Balance sheet');
        expect(document.activeElement?.localName).toBe('tr');
        expect(document.activeElement?.textContent).toContain('bs.ass');

        // the figures of a row are in the details, whatever tab of the content shows
        await click(fixture, getElement(root, 'ngx-e-bilanz-content'), 'Statement of changes in fixed assets');
        findFindingLink(root, 'Büroeinrichtung').click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(getStep(root)).toBe('Details');
        expect(document.activeElement?.localName).toBe('fieldset');
        expect(getShownStep(root).contains(document.activeElement)).toBe(true);

        // following a link sends nothing
        expect(findSent()).toEqual([]);
    });

    test('links the finding of an empty balance sheet to the journal the app configures', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const [fixture, root] = await render({ balanceSheetEmpty: true }, { journalLink: ['/bookkeeping', 'journal'] });

        await goToStep(fixture, root, 'Review');

        expect(getFindings(root)).toEqual([
            'Bilanzsumme, Summe Aktiva (bs.ass) The balance sheet states nothing, as no account has a balance at the end of the fiscal year. '
            + 'The books need to hold its balances, at least the opening balances it starts with. Open the journal'
        ]);
        const journal: HTMLAnchorElement | undefined = findFindingLinks(root).find(link => link.textContent.trim() === 'Open the journal');
        expect(journal?.getAttribute('href')).toBe('/bookkeeping/journal');
    });

    test('shows the positions with their accounts, a dash read as NIL for those the books don\'t state, and in red those that need a change', async () => {
        const [fixture, root] = await render();

        await goToStep(fixture, root, 'Review');

        // a finding is about Büroeinrichtung, so it and the positions it is summed into need a change
        const rowElements: Element[] = [...root.querySelectorAll('ngx-e-bilanz-content table')[0]?.querySelectorAll('tbody tr') ?? []];
        expect(rowElements.slice(0, 7).map(row => BookkeepingTestingUtilities.getText(row))).toEqual([
            'Bilanzsumme, Summe Aktiva Needs a change bs.ass €13,200.00',
            'Anlagevermögen Needs a change bs.ass.fixAss €1,800.00',
            'Immaterielle Vermögensgegenstände bs.ass.fixAss.intan – NIL',
            'Sachanlagen Needs a change bs.ass.fixAss.tan €1,800.00',
            'andere Anlagen, Betriebs- und Geschäftsausstattung Needs a change bs.ass.fixAss.tan.otherEquipm €1,800.00',
            `Büroeinrichtung Needs a change ${OFFICE_EQUIPMENT_POSITION} €1,800.00`,
            '0420 Office equipment €1,800.00'
        ]);
        expect(rowElements.slice(0, 7).map(row => row.classList.contains('bg-error-tint'))).toEqual([true, true, false, true, true, true, false]);
        const content: HTMLElement = getElement(root, 'ngx-e-bilanz-content');
        expect(BookkeepingTestingUtilities.getText(content)).toContain('A preview, as the books state it now with the details.');
        expect(BookkeepingTestingUtilities.getText(content)).toContain('– marks a position the tax administration');
        expect([...content.querySelectorAll('[role="tab"]')].map(tab => tab.textContent.trim()))
            .toEqual(['Balance sheet', 'Income statement', 'Statement of changes in fixed assets']);
        expect([...content.querySelectorAll('caption')].map(caption => caption.textContent.trim()))
            .toEqual(['Balance sheet', 'Income statement', 'Statement of changes in fixed assets']);
    });

    test('indents the statement of changes in fixed assets by the row each is summed into', async () => {
        const [fixture, root] = await render();

        await goToStep(fixture, root, 'Review');

        const table: Element | undefined = [...root.querySelectorAll('ngx-e-bilanz-content table')].at(-1);
        const headers: HTMLTableCellElement[] = [...table?.querySelectorAll<HTMLTableCellElement>('tbody th') ?? []];
        expect(headers.map(header => [header.childNodes[0]?.textContent?.trim(), [...header.classList].find(name => name.startsWith('ps-'))])).toEqual([
            ['Anlagevermögen', 'ps-3'],
            ['Sachanlagen', 'ps-7'],
            ['andere Anlagen, Betriebs- und Geschäftsausstattung', 'ps-11'],
            ['Büroeinrichtung', 'ps-15']
        ]);
        expect(BookkeepingTestingUtilities.getText(table?.querySelector('tbody tr:last-child')))
            .toBe(`Büroeinrichtung Needs a change ${OFFICE_EQUIPMENT_POSITION} €0.00 €2,000.00 – NIL €2,000.00 €0.00 – NIL €0.00 – NIL €2,000.00`);
    });

    test('shows the statement of changes in fixed assets of a commercial balance sheet with its values, the reconciliation values and the tax values', async () => {
        const [fixture, root] = await render({ accountingStandardProposal: COMMERCIAL_PROPOSAL });
        await goToStep(fixture, root, 'Review');
        const content: HTMLElement = getElement(root, 'ngx-e-bilanz-content');
        await click(fixture, content, 'Statement of changes in fixed assets');
        // the row of the office equipment in the table that shows, the panels of the other tabs hidden until found
        const shownRow: () => string = () => BookkeepingTestingUtilities.getText([...content.querySelectorAll('table')]
            .find(table => table.closest('[hidden]') == undefined)
            ?.querySelector('tbody tr:last-child'));
        const row: string = `Büroeinrichtung Needs a change ${OFFICE_EQUIPMENT_POSITION}`;

        expect(BookkeepingTestingUtilities.getText(content)).toContain('The E-Bilanz states each row with the values of the commercial balance sheet, what '
            + 'the Überleitungsrechnung changes of them, and the values of the tax balance sheet they add up to.');
        // without a register the app links to, nothing says it
        expect(BookkeepingTestingUtilities.getText(content)).not.toContain('register of the fixed assets');
        expect([...content.querySelectorAll('[role="tab"]')].map(tab => tab.textContent.trim())).toEqual([
            'Balance sheet',
            'Income statement',
            'Statement of changes in fixed assets',
            'Commercial balance sheet values',
            'Reconciliation values',
            'Tax balance sheet values'
        ]);
        // the books, what the tax balance sheet depreciates more, and what that leaves, NIL only where both are
        expect(shownRow()).toBe(`${row} €0.00 €2,000.00 – NIL €2,000.00 €0.00 – NIL €0.00 – NIL €2,000.00`);
        await click(fixture, content, 'Reconciliation values');
        expect(shownRow()).toBe(`${row} €0.00 €0.00 €0.00 €0.00 €0.00 €100.00 €100.00 €0.00 -€100.00`);
        await click(fixture, content, 'Tax balance sheet values');
        expect(shownRow()).toBe(`${row} €0.00 €2,000.00 €0.00 €2,000.00 €0.00 €100.00 €100.00 €0.00 €1,900.00`);
        // each row once by its id, which a finding links to the commercial one of
        const ids: string[] = [...content.querySelectorAll('tr[id]')].map(element => element.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect([...content.querySelectorAll('caption')].map(caption => caption.textContent.trim()).slice(2)).toEqual([
            'Statement of changes in fixed assets: Commercial balance sheet values',
            'Statement of changes in fixed assets: Reconciliation values',
            'Statement of changes in fixed assets: Tax balance sheet values'
        ]);

        // a finding shows the values of the commercial balance sheet again
        findFindingLink(root, 'Anlagevermögen').click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        await click(fixture, content, 'Statement of changes in fixed assets');
        expect(shownRow()).toBe(`${row} €0.00 €2,000.00 – NIL €2,000.00 €0.00 – NIL €0.00 – NIL €2,000.00`);
        // and so does the same finding chosen again
        await click(fixture, content, 'Tax balance sheet values');
        findFindingLink(root, 'Anlagevermögen').click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        await click(fixture, content, 'Statement of changes in fixed assets');
        expect(shownRow()).toBe(`${row} €0.00 €2,000.00 – NIL €2,000.00 €0.00 – NIL €0.00 – NIL €2,000.00`);
    });

    test('shows a tax balance sheet value of the statement of changes in fixed assets below 0 with the tax values of its row', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const [fixture, root] = await render(
            { accountingStandardProposal: COMMERCIAL_PROPOSAL, fixedAssetTaxValueBelowZero: true },
            { fixedAssetsLink: ['/bookkeeping', 'fixed-assets'] }
        );
        await goToStep(fixture, root, 'Review');
        const content: HTMLElement = getElement(root, 'ngx-e-bilanz-content');

        // what the books hold nothing of is stated from the register the app links to
        expect(BookkeepingTestingUtilities.getText(content)).toContain('An asset the books hold nothing of in the year, such as one depreciated in full '
            + 'before it and still held, is stated only once it is in the register of the fixed assets. Open the fixed assets');
        expect([...content.querySelectorAll('a')].find(link => link.textContent.trim() === 'Open the fixed assets')?.getAttribute('href'))
            .toBe('/bookkeeping/fixed-assets');
        // the records of the Überleitungsrechnung change it, not the figures of the row
        findFindingLink(root, 'Büroeinrichtung').click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        const shown: HTMLTableElement | undefined = [...content.querySelectorAll('table')].find(table => table.closest('[hidden]') == undefined);
        expect(shown?.querySelector('caption')?.textContent.trim()).toBe('Statement of changes in fixed assets: Tax balance sheet values');
        expect(document.activeElement?.id.endsWith(`-fixed-asset-${OFFICE_EQUIPMENT_POSITION}-tax`)).toBe(true);
        expect(shown?.contains(document.activeElement)).toBe(true);
    });

    test('previews again once an account is mapped or a figure entered, and prepares what the details state when it is sent as a test', async () => {
        const [fixture, root] = await render({ transmitter: 'configured' });

        // the account mappings show with the details
        const mappings: HTMLElement = await mapTransit(fixture, root);
        // eslint-disable-next-line unicorn/no-null -- the api takes null for a mapping without a credit position
        expect(backend.requests.find(request => request.method === 'PUT')?.body).toEqual({ position: TRANSIT_POSITION, creditPosition: null });
        // the account opens the mapping, its positions beside
        expect(mappings.querySelector('tbody button')?.textContent.trim()).toBe('1360 Money in transit');
        expect(mappings.querySelector('tbody')?.textContent).toContain(TRANSIT_POSITION);
        await goToStep(fixture, root, 'Review');
        expect(getFindings(root).some(finding => finding.startsWith('1360'))).toBe(false);

        // the figures of the row the findings name are those the books don't state
        await goToStep(fixture, root, 'Details');
        const preparation: HTMLElement = getElement(root, 'ngx-e-bilanz-preparation');
        expect([...preparation.querySelectorAll('fieldset label')].map(label => label.textContent.replace('*', '').trim())).toEqual([
            'Anschaffungs- und Herstellungskosten, Abgänge',
            'Abschreibungen, Sonderabschreibungen und sonstige Abzüge der Periode, planmäßige Abschreibung',
            'Zuschreibungen'
        ]);
        await enterDepreciation(fixture, root);
        await goToStep(fixture, root, 'Review');
        expect(getFindings(root)).toEqual([]);
        await goToStep(fixture, root, 'Send or file by hand');

        // nothing was prepared yet: sending it as a test prepares it first
        const input: unknown = { accountingStandard: 'unified', fixedAssets: FIGURES };
        expect(findRequests('POST', 'preview').at(-1)?.body).toEqual(input);
        expect(findRequests('POST', 'preparation')).toEqual([]);
        await click(fixture, getElement(root, 'ngx-e-bilanz-filing'), 'Send as a test');

        expect(findRequests('POST', 'preparation').map(request => request.body)).toEqual([input]);
        expect(findSent()).toEqual([`PUT ${backend.requests.find(request => request.method === 'PUT')?.url ?? ''}`, `POST ${STATE_URL}/preparation`, `POST ${STATE_URL}/test-transmission`]);
        expect(getRecords(root).map(row => row.split(' ')[0])).toContain('Prepared');
    });

    test('changes a mapping and deletes it after asking, in dialogs, and previews again after each', async () => {
        const [fixture, root] = await render({ transmitter: 'configured' });
        const mappings: HTMLElement = await mapTransit(fixture, root);
        const previews: number = findRequests('POST', 'preview').length;

        mappings.querySelector<HTMLButtonElement>('tbody button')?.click();
        const edit: HTMLDialogElement = await findDialog();
        await BookkeepingTestingUtilities.type(fixture, await findFormInput(edit, 'creditPosition'), OFFICE_EQUIPMENT_POSITION);
        expect(FormTestingUtilities.getText(edit, 'h2')).toBe('Edit the mapping of 1360 Money in transit');
        // the account of a mapping stays, a mapping of another account is another one
        expect(FormTestingUtilities.findLabelledCombobox(edit, 'Account')?.readOnly).toBe(true);
        await submitDialog(fixture, edit);
        expect(backend.requests.filter(request => request.method === 'PUT').at(-1)?.body)
            .toEqual({ position: TRANSIT_POSITION, creditPosition: OFFICE_EQUIPMENT_POSITION });
        expect(findRequests('POST', 'preview').length).toBe(previews + 1);

        // its row has the icon that deletes it as well
        expect(mappings.querySelector('tbody button[aria-label^="Delete"]')).not.toBeNull();
        mappings.querySelector<HTMLButtonElement>('tbody button')?.click();
        const mapping: HTMLDialogElement = await findDialog();
        await findFormInput(mapping, 'creditPosition');
        FormTestingUtilities.click(mapping, 'Delete');
        const question: HTMLDialogElement = await findDialog(mapping);
        expect(FormTestingUtilities.getText(question, 'h2')).toBe('Delete the mapping of 1360 Money in transit?');
        FormTestingUtilities.click(question, 'Delete');
        await vi.waitFor(async () => {
            TestBed.tick();
            await new Promise(resolve => setTimeout(resolve));
            expect(question.open).toBe(false);
        });
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(backend.requests.filter(request => request.method === 'DELETE').map(request => request.url.split('/').at(-1))).toEqual([ACCOUNT_IDS.transit]);
        expect(mappings.querySelector('tbody')?.textContent).toContain('No account is mapped to a position of its own.');
        expect(findRequests('POST', 'preview').length).toBe(previews + 2);
    });

    test('keeps the details editable once it is prepared, and prepares it again with what they state now', async () => {
        const [fixture, root] = await render({ stage: 'tested', transmitter: 'configured' });
        expect(getStep(root)).toBe('Send or file by hand');
        expect(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send to the tax administration').disabled).toBe(false);

        await goToStep(fixture, root, 'Details');
        expect(getAccountingStandard(root)).toBe(UNIFIED);
        // prepared, the select doesn't say where the proposal came from
        expect(BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-preparation'))).not.toContain('Proposed');
        await chooseAccountingStandard(fixture, root, TAX);
        await goToStep(fixture, root, 'Send or file by hand');

        // the test was of other details, so it doesn't count for them: the test is to do again, and says why
        expect(getSendStep(root)).toBe('Test it');
        expect(getDescription(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send as a test'))).toBe(TEST_OUTDATED);
        useFakeTimers();
        await click(fixture, getElement(root, 'ngx-e-bilanz-filing'), 'Send as a test');
        await wait(fixture, 6000);

        expect(findRequests('POST', 'preparation').map(request => request.body)).toEqual([{ accountingStandard: 'tax', fixedAssets: FIGURES }]);
        expect(BookkeepingTestingUtilities.getText(getMessage(root))).toBe('The test was accepted. The E-Bilanz can be sent for real now.');
        expect(getSendStep(root)).toBe('Send it for real');
        expect(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send to the tax administration').disabled).toBe(false);
    });

    test.each<[string, FakeEBilanzBackendOptions, string]>([
        ['not prepared, at its details', {}, 'Details'],
        ['prepared, at filing it', { stage: 'prepared', transmitter: 'configured' }, 'Send or file by hand'],
        ['tested, at filing it', { stage: 'tested', transmitter: 'configured' }, 'Send or file by hand'],
        ['prepared before the books changed, at reviewing it again', { stage: 'tested', transmitter: 'configured', booksChanged: true }, 'Review']
    ])('opens the E-Bilanz %s', async (_, options, step) => {
        const [, root] = await render(options);

        expect(getStep(root)).toBe(step);
        expect(getDoneSteps(root)).toEqual(STEPS.slice(0, STEPS.indexOf(step)));
    });

    test('shows every step as done once the E-Bilanz is filed, with how it was filed', async () => {
        const [fixture, root] = await render({ stage: 'transmitted', transmitter: 'configured' });

        expect(getStep(root)).toBe('');
        expect(getDoneSteps(root)).toEqual(STEPS);
        expect(root.querySelector(SHOWN_STEP)).toBeNull();
        const summary: string = getNotice(root);
        expect(summary).toContain('The E-Bilanz was sent to the tax administration on 03/02/2026');
        expect(summary).toContain('and accepted, with the ticket ET-2025-0005.');
        expect(summary).toContain('To correct it, reopen the fiscal year, post the corrections and close it again.');

        // nothing differs from what was filed, so the review shows it, and nothing asks what a correction corrects
        await goToStep(fixture, root, 'Review');
        expect(BookkeepingTestingUtilities.getText(getShownStep(root))).not.toContain(DETAILS_MISSING);
        expect(getFindings(root)).toEqual([]);
        expect(root.querySelector('ngx-e-bilanz-content table')).not.toBeNull();
    });

    test('says in a warning that sending isn\'t set up without a transmitter, in plain words, and offers only filing by hand', async () => {
        const [, root] = await render({ stage: 'prepared', transmitter: 'missing' });
        const step: HTMLElement = getShownStep(root);

        expect(BookkeepingTestingUtilities.getText(step.querySelector('ui-callout'))).toContain(NO_TRANSMITTER);
        // sending, its text and the certificate it needs are no use without one
        expect(BookkeepingTestingUtilities.getText(step)).not.toContain('Send the E-Bilanz from here');
        expect([...step.querySelectorAll('button')].map(button => BookkeepingTestingUtilities.getText(button)))
            .not.toContain('Send as a test');
        expect(step.querySelector('ngx-e-bilanz-certificate')).toBeNull();
        for (const reason of TECHNICAL_REASONS) {
            expect(BookkeepingTestingUtilities.getText(root)).not.toContain(reason);
        }
        expect(findButton(step, 'Mark as filed by hand').disabled).toBe(false);
        expect(findButton(step, 'Download XBRL (.xbrl)').disabled).toBe(false);
    });

    test('starts sending with the ELSTER certificate while it isn\'t uploaded, without the later steps, and offers to upload it', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'no-certificate' });

        expect(getSendStep(root)).toBe(CERTIFICATE_STEP);
        // no warning: the later steps don't show yet, and can't be gone to
        expect(getShownStep(root).querySelector('ui-callout')).toBeNull();
        expect(findSendStepButtons(root)).toEqual([]);
        // its empty file field says it isn't uploaded
        expect(await findFormInput(getShownStep(root), 'certificate')).toBeDefined();
        expect(BookkeepingTestingUtilities.getText(getShownStep(root))).not.toContain('No certificate is uploaded.');
        for (const reason of TECHNICAL_REASONS) {
            expect(BookkeepingTestingUtilities.getText(root)).not.toContain(reason);
        }

        // a user who doesn't upload it reads who does, without the field
        getHost(fixture).canManage.set(false);
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-certificate'))).toContain(NO_CERTIFICATE_FOR_OTHERS);
        expect(getShownStep(root).querySelector('input[type="file"]')).toBeNull();
    });

    test('files it by hand without a test and without a transmitter: downloads it and marks it as filed', async () => {
        stubDownloads();
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'missing' });

        await click(fixture, getShownStep(root), 'Download XBRL (.xbrl)');
        findButton(getShownStep(root), 'Mark as filed by hand').click();
        const dialog: HTMLDialogElement = await findDialog();
        // its fields load with the form
        await findFormInput(dialog, 'filedOn');
        await attachFile(fixture, dialog, new File(['%PDF-1.7'], 'protocol-2025.pdf', { type: 'application/pdf' }));
        await enterFiledOn(fixture, dialog);
        FormTestingUtilities.click(dialog, 'Mark as filed');
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        // prepared as the details state it, so it isn't prepared again
        expect(findSent()).toEqual([`POST ${STATE_URL}/manual-filing`]);
        expect(backend.requests.filter(request => request.url.endsWith('/export'))).toHaveLength(1);
        expect(backend.getFilings().map(record => record.kind)).toEqual([EBilanzFilingKind.PREPARED, EBilanzFilingKind.MANUAL_FILING]);
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
        expect(getDoneSteps(root)).toEqual(STEPS);
        expect(getNotice(root)).toContain('The E-Bilanz was filed by hand on 03/01/2026.');
    });

    test('prepares it again before it is downloaded once the books changed since it was prepared', async () => {
        const saved: string[] = stubDownloads();
        const [fixture, root] = await render({ stage: 'prepared', booksChanged: true });
        await goToStep(fixture, root, 'Send or file by hand');

        await click(fixture, getShownStep(root), 'Download XBRL (.xbrl)');

        expect(findSent()).toEqual([`POST ${STATE_URL}/preparation`]);
        expect(findRequests('POST', 'preparation').map(request => request.body)).toEqual([{ accountingStandard: 'unified', fixedAssets: FIGURES }]);
        expect(saved).toEqual(['e-bilanz-2025-01-01-2025-12-31.xbrl']);
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Prepared');
    });

    test('sends nothing by itself: not when it loads, also once it could be sent for real, and not when going to a step', async () => {
        const [fixture, root] = await render({ stage: 'tested', transmitter: 'configured' });
        await new Promise(resolve => setTimeout(resolve, 50));
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(findSent()).toEqual([]);

        for (const step of ['Details', 'Review', 'Send or file by hand', 'Review']) {
            await goToStep(fixture, root, step);
        }
        await click(fixture, getElement(root, 'ngx-e-bilanz-content'), 'Income statement');
        // the button of the last step shows the records
        await goToStep(fixture, root, 'Send or file by hand');
        await click(fixture, getShownStep(root), 'Show the records');
        expect(document.activeElement?.textContent.trim()).toBe('Records');
        expect(getElement(root, 'ngx-e-bilanz-filings').contains(document.activeElement)).toBe(true);

        expect(findSent()).toEqual([]);
    });

    test('shows sending for real only once a test of the same content was accepted, after the certificate and the test', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'configured' });
        // the certificate is done and may be gone back to, sending for real may not yet
        expect(getSendStep(root)).toBe('Test it');
        expect(findSendStepButtons(root)).toEqual([`${CERTIFICATE_STEP} completed`]);
        // nothing beyond being the step to do before the first test
        expect(getDescription(findButton(getShownStep(root), 'Send as a test'))).toBe('');

        useFakeTimers();
        await click(fixture, getShownStep(root), 'Send as a test');
        expect(findRequests('POST', 'test-transmission')).toHaveLength(1);
        await wait(fixture, 6000);

        const message: HTMLElement = getMessage(root);
        expect(BookkeepingTestingUtilities.getText(message)).toBe('The test was accepted. The E-Bilanz can be sent for real now.');
        expect(document.activeElement).toBe(message);
        expect(getStep(root)).toBe('Send or file by hand');
        expect(getSendStep(root)).toBe('Send it for real');
        expect(findSendStepButtons(root)).toEqual([`${CERTIFICATE_STEP} completed`, 'Test it completed']);
        expect(findButton(getShownStep(root), 'Send to the tax administration').disabled).toBe(false);
        // the test sent nothing for real, and it was prepared as the details state it
        expect(findRequests('POST', 'transmission')).toEqual([]);
        expect(findRequests('POST', 'preparation')).toEqual([]);
    });

    test('goes back to the done ELSTER certificate by its name, like to replace it, and on again to the step to do', async () => {
        const [fixture, root] = await render({ stage: 'tested', transmitter: 'configured' });
        expect(getSendStep(root)).toBe('Send it for real');

        await clickSendStep(fixture, root, `${CERTIFICATE_STEP} completed`);
        expect(getSendStep(root)).toBe(CERTIFICATE_STEP);
        expect(BookkeepingTestingUtilities.getText(getShownStep(root))).toContain('acme-software.pfx');
        // the step to do hides meanwhile, rendered still
        expect(findButton(getShownStep(root), 'Send to the tax administration').closest('[hidden]')).not.toBeNull();
        // the steps after it are reached, so the user goes on by their names as well
        expect(findSendStepButtons(root)).toEqual(['Test it', 'Send it for real']);

        await clickSendStep(fixture, root, 'Send it for real');
        expect(getSendStep(root)).toBe('Send it for real');
    });

    test('shows what the tax administration answered when it refuses a test, and keeps the test to do, saying when it was refused', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'configured', transmissionOutcome: 'refused' });

        useFakeTimers();
        await click(fixture, getShownStep(root), 'Send as a test');
        await wait(fixture, 6000);

        expect(BookkeepingTestingUtilities.getText(getMessage(root).querySelector('[role="alert"]')))
            .toBe('Error The test was refused. The tax administration answered: Die Steuernummer 1121081508150 ist für das Finanzamt 1121 ungültig.');
        expect(getStep(root)).toBe('Send or file by hand');
        expect(getSendStep(root)).toBe('Test it');
        expect(getDescription(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send as a test'))).toMatch(/^Refused on \d\d\/\d\d\/\d{4}/);
    });

    test('asks before sending for real, saying what is sent and that it is final, and sends nothing when the user cancels', async () => {
        const [fixture, root] = await render({ stage: 'tested', transmitter: 'configured' });

        findButton(getShownStep(root), 'Send to the tax administration').click();
        const dialog: HTMLDialogElement = await findDialog();
        const text: string = BookkeepingTestingUtilities.getText(dialog);
        expect(text).toContain('Send the E-Bilanz 2025 to the tax administration?');
        expect(text).toContain('This sends the E-Bilanz of Acme Software UG (haftungsbeschränkt), tax number 1121081508150, for the fiscal year '
            + '01/01/2025 – 12/31/2025, as it was prepared on 03/02/2026');
        expect(text).toContain('It states 20 positions in the version 6.9 of the taxonomy, with the accounts of each position and the statement '
            + `of changes in fixed assets. Its balance sheet: ${UNIFIED}.`);
        expect(text).toContain('with the ticket TT-2025-0003.');
        expect(text).toContain('This is final: the tax administration keeps what it receives, and it can\'t be taken back.');
        FormTestingUtilities.click(dialog, 'Cancel');
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        expect(findRequests('POST', 'transmission')).toEqual([]);
        expect(backend.getFilings().map(record => record.kind))
            .toEqual([EBilanzFilingKind.PREPARED, EBilanzFilingKind.TEST_TRANSMISSION, EBilanzFilingKind.TEST_TRANSMISSION]);
    });

    test('sends for real once the user confirmed, and shows the transmission with its ticket and protocol', async () => {
        const [fixture, root] = await render({ stage: 'tested', transmitter: 'configured' });

        useFakeTimers();
        findButton(getShownStep(root), 'Send to the tax administration').click();
        FormTestingUtilities.click(await findDialog(), 'Send for real');
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(findRequests('POST', 'transmission')).toHaveLength(1);
        await wait(fixture, 6000);

        expect(BookkeepingTestingUtilities.getText(getMessage(root))).toBe('The E-Bilanz was sent and accepted, with the ticket ET-2025-0005.');
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
        expect(getDoneSteps(root)).toEqual(STEPS);
        const rows: string[] = getRecords(root);
        // the record each transmission started with, and the one of its result
        expect(rows.map(row => row.split(' ')[0])).toEqual(['Prepared', 'Test', 'Test', 'Transmission', 'Transmission']);
        expect(rows[3]).toContain('Started');
        expect(rows[4]).toContain('ET-2025-0005 Accepted');
        expect(root.querySelector('button[aria-label="Download transmission-protocol-2025.pdf"]')).not.toBeNull();
        // once it is filed, it isn't sent or filed again
        await goToStep(fixture, root, 'Send or file by hand');
        expect(getDescription(findButton(getShownStep(root), 'Send to the tax administration'))).toBe('The E-Bilanz is filed as it was prepared.');
        expect(findButton(getShownStep(root), 'Mark as filed by hand').disabled).toBe(true);
    });

    test('downloads the export of each exporter under the name the api gives it', async () => {
        const saved: string[] = stubDownloads();
        const [fixture, root] = await render({ stage: 'prepared' });

        await click(fixture, getShownStep(root), 'Download XBRL (.xbrl)');

        expect(backend.requests.filter(request => request.url.endsWith('/export')).map(request => request.params.get('exporter'))).toEqual(['xbrl']);
        expect(saved).toEqual(['e-bilanz-2025-01-01-2025-12-31.xbrl']);
    });

    test('disables the download with plain words while the app can\'t write the E-Bilanz as a file', async () => {
        const [, root] = await render({ stage: 'prepared', exporters: [] });

        const button: HTMLButtonElement = findButton(getShownStep(root), 'Download the E-Bilanz');
        expect(button.disabled).toBe(true);
        expect(getDescription(button)).toBe('It can\'t be downloaded: this app can\'t write the E-Bilanz as a file. To download it, ask your administrator '
            + 'to set up the download.');
    });

    test('marks a fiscal year without records as filed elsewhere once the user confirmed, with an api that records it', async () => {
        const [fixture, root] = await render({}, { apiRecordsFiledElsewhere: true });
        const step: HTMLElement = getShownStep(root);

        findButton(step, 'Mark as filed elsewhere').click();
        const dialog: HTMLDialogElement = await findDialog();
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('It counts as filed, and nothing is sent from here.');
        FormTestingUtilities.click(dialog, 'Mark as filed elsewhere');
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        expect(findRequests('POST', 'filed-elsewhere')).toHaveLength(1);
        expect(BookkeepingTestingUtilities.getText(getMessage(root))).toBe('The E-Bilanz was marked as filed elsewhere.');
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
        // once it has a record, a filing of its own here is recorded by hand instead
        expect(root.querySelector('ngx-e-bilanz-filed-elsewhere button')).toBeNull();
        expect(getRecords(root).at(-1)).toContain('Filed elsewhere');
    });

    test('doesn\'t offer marking it as filed elsewhere without an api that records it, or to a user who may not send', async () => {
        const [, root] = await render();
        expect(root.querySelector('ngx-e-bilanz-filed-elsewhere button')).toBeNull();

        TestBed.resetTestingModule();
        const [, withoutPermission] = await render({}, { apiRecordsFiledElsewhere: true, canTransmit: false }, ConfiguredHostComponent);
        expect(withoutPermission.querySelector('ngx-e-bilanz-filed-elsewhere button')).toBeNull();
    });

    test('only offers marking a fiscal year no version of the taxonomy covers as filed elsewhere, and shows it as filed then', async () => {
        const [fixture, root] = await render({ withoutTaxonomy: true }, { apiRecordsFiledElsewhere: true });

        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-callout')))
            .toContain('No version of the taxonomy of the E-Bilanz covers this fiscal year');
        expect(root.querySelector('ngx-e-bilanz-steps')).toBeNull();
        // nothing is previewed for it
        expect(findRequests('POST', 'preview')).toEqual([]);

        findButton(root, 'Mark as filed elsewhere').click();
        FormTestingUtilities.click(await findDialog(), 'Mark as filed elsewhere');
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        expect(findRequests('POST', 'filed-elsewhere')).toHaveLength(1);
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
        expect(root.querySelector('ngx-e-bilanz-steps')).not.toBeNull();
    });

    test('marks it as filed by hand only with the protocol and the day it was filed', async () => {
        const [fixture, root] = await render({ stage: 'prepared' });

        findButton(getShownStep(root), 'Mark as filed by hand').click();
        const dialog: HTMLDialogElement = await findDialog();
        FormTestingUtilities.click(dialog, 'Mark as filed');
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(findRequests('POST', 'manual-filing')).toEqual([]);
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('This field is required.');

        const protocol: File = new File(['%PDF-1.7'], 'protocol-2025.pdf', { type: 'application/pdf' });
        await attachFile(fixture, dialog, protocol);
        FormTestingUtilities.click(dialog, 'Mark as filed');
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        // the day has no default, today is rarely the day it was filed
        expect(findRequests('POST', 'manual-filing')).toEqual([]);

        await enterFiledOn(fixture, dialog);
        FormTestingUtilities.click(dialog, 'Mark as filed');
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        const sent: unknown = findRequests('POST', 'manual-filing')[0]?.body;
        expect(sent instanceof FormData && sent.get('protocol')).toEqual(protocol);
        expect(sent instanceof FormData && sent.get('filedAt')).toBe('2026-03-01');
        expect(BookkeepingTestingUtilities.getText(getMessage(root))).toBe('The E-Bilanz was marked as filed by hand.');
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
        expect(getRecords(root).at(-1)).toContain('Filed by hand');
    });

    test('uploads the certificate with its PIN in its step, which it never shows again, and corrects a PIN alone', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'no-certificate' });
        // it shows where the E-Bilanz is sent from
        const certificate: HTMLElement = getElement(getShownStep(root), 'ngx-e-bilanz-filing ngx-e-bilanz-certificate');
        expect(BookkeepingTestingUtilities.getText(certificate)).toContain('The transmitter signs the E-Bilanz with the certificate');
        // the PIN is no password of the app, which a password manager would offer to save
        expect((await findFormInput(certificate, 'pin')).autocomplete).toBe('off');
        // no dots while no certificate is uploaded, which has no PIN yet
        expect((await findFormInput(certificate, 'pin')).placeholder).toBe('');
        // nothing to save before the user enters something
        expect(findButtonTexts(certificate).filter(text => /^(Upload|Save)/.test(text))).toEqual([]);
        const puts: () => FormData[] = () => backend.requests
            .filter(request => request.method === 'PUT')
            .flatMap(request => request.body instanceof FormData ? [request.body] : []);
        // what the latest upload sent: the certificate, if any, and the PIN
        const sent: () => (FormDataEntryValue | undefined)[] = () => {
            const body: FormData | undefined = puts().at(-1);
            return [body?.get('certificate') ?? undefined, body?.get('pin') ?? undefined];
        };

        // a PIN that doesn't open the certificate shows at its field, and nothing is uploaded
        const file: File = new File(['pfx'], 'acme.pfx', { type: 'application/x-pkcs12' });
        const pin: HTMLInputElement = await enterCertificate(fixture, certificate, file, '000000');
        await click(fixture, certificate, 'Upload the certificate');
        expect(BookkeepingTestingUtilities.getText(certificate)).toContain('The PIN needs to be the one of the certificate.');
        expect(getSendStep(root)).toBe(CERTIFICATE_STEP);

        await BookkeepingTestingUtilities.type(fixture, pin, '123456');
        await click(fixture, certificate, 'Upload the certificate');
        expect(sent()).toEqual([file, '123456']);
        expect(getSendStep(root)).toBe('Test it');
        expect(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send as a test').disabled).toBe(false);

        // back in its step, it shows the uploaded file, and dots in place of its PIN, which the api never answers
        await clickSendStep(fixture, root, `${CERTIFICATE_STEP} completed`);
        expect(BookkeepingTestingUtilities.getText(certificate)).toContain('acme.pfx');
        expect([(await findFormInput(certificate, 'pin')).value, (await findFormInput(certificate, 'pin')).placeholder]).toEqual(['', '••••••']);

        // a PIN alone corrects the one of the certificate uploaded, which isn't sent again and needs no question. Then
        // the step to do shows again, whose heading takes the focus from the button that hides
        await BookkeepingTestingUtilities.type(fixture, await findFormInput(certificate, 'pin'), '654321');
        await click(fixture, certificate, 'Save the PIN');
        expect(sent()).toEqual([undefined, '654321']);
        expect(getSendStep(root)).toBe('Test it');
        expect(document.activeElement?.textContent.trim()).toBe('Test it');
        // the field shows the dots again, as after a reload
        await clickSendStep(fixture, root, `${CERTIFICATE_STEP} completed`);
        expect([(await findFormInput(certificate, 'pin')).value, (await findFormInput(certificate, 'pin')).placeholder]).toEqual(['', '••••••']);
        expect(BookkeepingTestingUtilities.getText(certificate)).toContain('acme.pfx');

        // another certificate replaces it, which can't be undone, so it asks first, and keeps it when the user cancels
        const replacement: File = new File(['pfx 2'], 'acme-2027.pfx', { type: 'application/x-pkcs12' });
        await enterCertificate(fixture, certificate, replacement, '654321');
        await click(fixture, certificate, 'Upload the certificate');
        let dialog: HTMLDialogElement = await findDialog();
        expect(BookkeepingTestingUtilities.getText(dialog)).toContain('Replace the certificate?');
        await click(fixture, dialog, 'Cancel');
        expect(puts()).toHaveLength(3);

        await click(fixture, certificate, 'Upload the certificate');
        dialog = await findDialog();
        await click(fixture, dialog, 'Replace');
        await vi.waitFor(() => expect(puts()).toHaveLength(4), { timeout: 5000, interval: 50 });
        await vi.waitFor(() => expect(getSendStep(root)).toBe('Test it'), { timeout: 5000, interval: 50 });
    });

    test('shows the account mappings with the details, and the certificate with filing it', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'no-certificate' });
        expect(getShownStep(root).querySelector('ngx-e-bilanz-certificate')).not.toBeNull();
        expect(root.querySelector('ngx-e-bilanz-account-mappings')).toBeNull();

        await goToStep(fixture, root, 'Review');
        expect(getShownStep(root).querySelector('ngx-e-bilanz-certificate')).toBeNull();
        expect(root.querySelector('ngx-e-bilanz-account-mappings')).toBeNull();

        await goToStep(fixture, root, 'Details');
        expect(getShownStep(root).querySelector('ngx-e-bilanz-certificate')).toBeNull();
        expect(root.querySelector('ngx-e-bilanz-account-mappings')).not.toBeNull();
    });

    test('hides what the user may not do, and still previews other details', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'configured' });
        const host: HostComponent = getHost(fixture);
        host.canPrepare.set(false);
        host.canTransmit.set(false);
        host.canManage.set(false);
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        expect(root.querySelector('ngx-e-bilanz-account-mappings, ngx-e-bilanz-certificate, ngx-e-bilanz-filing')).toBeNull();
        expect(BookkeepingTestingUtilities.getText(getShownStep(root)))
            .toContain('You may read the E-Bilanz, but not send it, download it or mark it as filed.');
        await goToStep(fixture, root, 'Details');
        expect(root.querySelector('ngx-e-bilanz-account-mappings')).toBeNull();
        const previews: number = findRequests('POST', 'preview').length;
        await chooseAccountingStandard(fixture, root, TAX);
        expect(findRequests('POST', 'preview')).toHaveLength(previews + 1);
        expect(findSent()).toEqual([]);
    });

    test('doesn\'t link a finding about an account while the account mappings don\'t show', async () => {
        const [fixture, root] = await render({}, {}, ConfiguredHostComponent);

        await goToStep(fixture, root, 'Review');

        expect(getFindings(root)[0]).toContain('1360 Money in transit');
        expect(findFindingLinks(root).map(link => link.textContent.trim())).not.toContain('1360');
    });

    test('takes the permissions from the config of the E-Bilanz while the inputs aren\'t set', async () => {
        // with a transmitter, as sending only shows with one
        const [, root] = await render({ stage: 'prepared', transmitter: 'no-certificate' }, { canTransmit: true }, ConfiguredHostComponent);

        expect(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send as a test')).toBeDefined();
        expect(findButtonTexts(getShownStep(root))).not.toContain('Download XBRL (.xbrl)');
        expect(findButtonTexts(getShownStep(root))).toContain('Mark as filed by hand');
        // whether it is uploaded, without the field of a user who may manage it
        expect(BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-certificate'))).toContain(NO_CERTIFICATE_FOR_OTHERS);
    });

    test('goes back to the review, saying why, once the books changed since it was prepared', async () => {
        const [fixture, root] = await render({ stage: 'tested', transmitter: 'configured', booksChanged: true });

        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Prepared before the books changed');
        expect(getStep(root)).toBe('Review');
        expect(getNotice(root)).toContain('The books or the details changed since the E-Bilanz was prepared. Sending it as a test or downloading it '
            + 'prepares it again.');
        await goToStep(fixture, root, 'Send or file by hand');
        expect(getSendStep(root)).toBe('Test it');
        expect(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send as a test').disabled).toBe(false);
        // the accepted test is of the books before they changed, so it needs a new one
        expect(getDescription(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send as a test'))).toBe(TEST_OUTDATED);
    });

    test('says why filing is disabled for a user who may not prepare it while it isn\'t prepared', async () => {
        const [fixture, root] = await render({ transmitter: 'configured' });
        getHost(fixture).canPrepare.set(false);
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        await mapTransit(fixture, root);
        await enterDepreciation(fixture, root);
        await goToStep(fixture, root, 'Send or file by hand');

        const testButton: HTMLButtonElement = findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send as a test');
        expect(testButton.disabled).toBe(true);
        expect(getDescription(testButton)).toBe('The E-Bilanz isn\'t prepared yet. Someone who may prepare it needs to send it as a test or '
            + 'download it first.');
    });

    describe('filed', () => {
        // how often the E-Bilanz said that it became filed.
        function getFilings(fixture: ComponentFixture<unknown>): number | undefined {
            return fixture.componentInstance instanceof FiledHostComponent ? fixture.componentInstance.filings() : undefined;
        }

        test('emits once the E-Bilanz becomes filed while it shows', async () => {
            const [fixture, root] = await render({ stage: 'tested', transmitter: 'configured' }, {}, FiledHostComponent);
            expect(getFilings(fixture)).toBe(0);

            useFakeTimers();
            findButton(getShownStep(root), 'Send to the tax administration').click();
            FormTestingUtilities.click(await findDialog(), 'Send for real');
            await BookkeepingTestingUtilities.renderAnswered(fixture);
            // still being sent
            expect(getFilings(fixture)).toBe(0);
            await wait(fixture, 6000);

            expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
            expect(getFilings(fixture)).toBe(1);
        });

        test('doesn\'t emit for an E-Bilanz that was filed already when it showed', async () => {
            const [fixture, root] = await render({ stage: 'transmitted', transmitter: 'configured' }, {}, FiledHostComponent);
            await BookkeepingTestingUtilities.renderAnswered(fixture);

            expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
            expect(getFilings(fixture)).toBe(0);
        });
    });

    describe('sending in the background', () => {
        test('says that it is being sent, disables sending, and loads again less and less often until the result is there', async () => {
            useFakeTimers();
            const [fixture, root] = await render({ stage: 'tested', transmitter: 'configured', transmissionDurationInMs: 30_000 });

            findButton(getShownStep(root), 'Send to the tax administration').click();
            FormTestingUtilities.click(await findDialog(), 'Send for real');
            await BookkeepingTestingUtilities.renderAnswered(fixture);
            const loadedBefore: number = findStateRequests().length;

            const transmission: string = BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-transmission'));
            expect(transmission).toContain('Sending to ELSTER…');
            expect(transmission).toContain('This can take several minutes. You can leave this page; the result is recorded.');
            const transmit: HTMLButtonElement = findButton(getShownStep(root), 'Send to the tax administration');
            expect(transmit.disabled).toBe(true);
            expect(getDescription(transmit)).toBe('It is being sent to ELSTER right now. Wait for the result, which shows above.');
            expect(findButton(getShownStep(root), 'Mark as filed by hand').disabled).toBe(true);
            expect(findButton(getShownStep(root), 'Send as a test').disabled).toBe(true);

            // after 2, 3, 4.5, 6.75 and 10.125 seconds: 26.375 seconds
            await wait(fixture, 27_000);
            expect(findStateRequests().length - loadedBefore).toBe(5);
            expect(getElement(root, 'ngx-e-bilanz-transmission').textContent).toContain('Sending to ELSTER…');

            // the result is there after 30 seconds, and loaded with the next poll after 41.6 seconds
            await wait(fixture, 15_000);
            expect(BookkeepingTestingUtilities.getText(getMessage(root))).toContain('The E-Bilanz was sent and accepted, with the ticket ET-2025-0005.');
            expect(getElement(root, 'ngx-e-bilanz-transmission').textContent).not.toContain('Sending to ELSTER');
            expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');

            // and it stops then, sending nothing by itself
            const loadedAfter: number = findStateRequests().length;
            await wait(fixture, 120_000);
            expect(findStateRequests()).toHaveLength(loadedAfter);
            expect(findSent()).toEqual([`POST ${STATE_URL}/transmission`]);
        });

        test('goes on waiting for a transmission that was being sent when it opened', async () => {
            useFakeTimers();
            const [fixture, root] = await render({ stage: 'sending', transmitter: 'configured' });

            expect(getElement(root, 'ngx-e-bilanz-transmission').textContent).toContain('Sending to ELSTER…');
            await wait(fixture, 6000);

            expect(BookkeepingTestingUtilities.getText(getMessage(root))).toContain('The E-Bilanz was sent and accepted, with the ticket ET-2025-0005.');
            expect(findSent()).toEqual([]);
        });

        test('stops loading again once it is destroyed', async () => {
            useFakeTimers();
            const [fixture] = await render({ stage: 'sending', transmitter: 'configured', transmissionDurationInMs: 600_000 });
            await wait(fixture, 2500);
            const loaded: number = findStateRequests().length;

            fixture.destroy();
            await vi.advanceTimersByTimeAsync(120_000);

            expect(findStateRequests()).toHaveLength(loaded);
        });

        test('says what failed when nothing was sent, which can be sent again', async () => {
            useFakeTimers();
            const [fixture, root] = await render({ stage: 'sending', transmitter: 'configured', transmissionOutcome: 'not-sent' });

            await wait(fixture, 6000);

            expect(BookkeepingTestingUtilities.getText(getMessage(root).querySelector('[role="alert"]')))
                .toBe('Error Sending failed, and nothing reached the tax administration, so it can be sent again. What failed: '
                    + 'The ELSTER certificate could not be read: its PIN is wrong.');
            expect(getElement(root, 'ngx-e-bilanz-transmission').textContent).toBe('');
            expect(findButton(getShownStep(root), 'Send to the tax administration').disabled).toBe(false);
        });

        test('warns that a failed transmission may have been sent, with what failed', async () => {
            useFakeTimers();
            const [fixture, root] = await render({ stage: 'sending', transmitter: 'configured', transmissionOutcome: 'failed' });

            await wait(fixture, 6000);

            const warning: string = BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-transmission [role="alert"]'));
            expect(warning).toContain('It may have been sent. Check in ELSTER whether it arrived before you do anything else.');
            expect(warning).toContain('The transmission started on 03/02/2026');
            expect(warning).toContain('The connection to ELSTER was reset while the E-Bilanz was sent. read ECONNRESET');
            expect(getDescription(findButton(getShownStep(root), 'Send to the tax administration')))
                .toBe('It may have been sent already. Check in ELSTER whether it arrived, then mark it as filed by hand or say that ELSTER didn\'t receive it.');
        });
    });

    describe('a transmission whose result is not known', () => {
        test('keeps one for real from being sent, and is settled by marking it as filed by hand', async () => {
            const [fixture, root] = await render({ stage: 'unknown', transmitter: 'configured' });
            const warning: HTMLElement = getElement(root, 'ngx-e-bilanz-transmission [role="alert"]');

            expect(BookkeepingTestingUtilities.getText(warning)).toContain('The result isn\'t known');
            expect(BookkeepingTestingUtilities.getText(warning)).toContain('It may have been sent. Check in ELSTER whether it arrived before you do anything else.');
            expect(BookkeepingTestingUtilities.getText(warning)).toContain('The transmitter did not answer in time.');
            expect(findButton(getShownStep(root), 'Send to the tax administration').disabled).toBe(true);
            // a test is another kind, which it doesn't keep from being sent
            expect(findButton(getShownStep(root), 'Send as a test').disabled).toBe(false);

            findButton(warning, 'Mark as filed by hand').click();
            const dialog: HTMLDialogElement = await findDialog();
            await attachFile(fixture, dialog, new File(['%PDF-1.7'], 'elster-2025.pdf', { type: 'application/pdf' }));
            await enterFiledOn(fixture, dialog);
            FormTestingUtilities.click(dialog, 'Mark as filed');
            await BookkeepingTestingUtilities.renderAnswered(fixture);

            expect(findSent()).toEqual([`POST ${STATE_URL}/manual-filing`]);
            expect(root.querySelector('ngx-e-bilanz-transmission [role="alert"]')).toBeNull();
            expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
        });

        test('asks what confirming that ELSTER didn\'t receive it means, sends nothing when cancelled, and can be sent again once confirmed', async () => {
            const [fixture, root] = await render({ stage: 'unknown', transmitter: 'configured' });

            findButton(getElement(root, 'ngx-e-bilanz-transmission'), 'ELSTER did not receive it').click();
            let dialog: HTMLDialogElement = await findDialog();
            const text: string = BookkeepingTestingUtilities.getText(dialog);
            expect(text).toContain('ELSTER did not receive it?');
            expect(text).toContain('Only confirm this once you checked in ELSTER that it did not arrive.');
            expect(text).toContain('If it did arrive, sending it again files it twice.');
            FormTestingUtilities.click(dialog, 'Cancel');
            await BookkeepingTestingUtilities.renderAnswered(fixture);
            expect(findSent()).toEqual([]);

            findButton(getElement(root, 'ngx-e-bilanz-transmission'), 'ELSTER did not receive it').click();
            dialog = await findDialog();
            FormTestingUtilities.click(dialog, 'It did not arrive');
            await BookkeepingTestingUtilities.renderAnswered(fixture);

            expect(findSent()).toEqual([`POST ${STATE_URL}/transmission-not-received`]);
            expect(BookkeepingTestingUtilities.getText(getMessage(root))).toContain('Recorded that ELSTER did not receive it. It can be sent again.');
            expect(root.querySelector('ngx-e-bilanz-transmission [role="alert"]')).toBeNull();
            expect(findButton(getShownStep(root), 'Send to the tax administration').disabled).toBe(false);
            expect(backend.getFilings().at(-1)?.status).toBe('not-received');
        });

        test('shows the refusal of the api, like a second factor the user didn\'t give', async () => {
            const [fixture, root] = await render({ stage: 'unknown', transmitter: 'configured' });
            vi.spyOn(backend, 'findAnswer').mockImplementationOnce(() => ({
                status: 403,
                body: { status: 403, name: 'SecondFactorRequiredError', message: 'The request needs a second factor.', paragraphs: ['The request needs a second factor.'] }
            }));

            findButton(getElement(root, 'ngx-e-bilanz-transmission'), 'ELSTER did not receive it').click();
            FormTestingUtilities.click(await findDialog(), 'It did not arrive');
            await BookkeepingTestingUtilities.renderAnswered(fixture);

            expect(BookkeepingTestingUtilities.getText(getMessage(root).querySelector(':scope > [role="alert"]'))).toBe('Error The request needs a second factor.');
            expect(root.querySelector('ngx-e-bilanz-transmission [role="alert"]')).not.toBeNull();
        });
    });

    describe('correcting a filed E-Bilanz', () => {
        test('asks what the correction corrects once the books changed since it was filed, and prepares it with that', async () => {
            const [fixture, root] = await render({ stage: 'transmitted', transmitter: 'configured', booksChanged: true });

            expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed, being corrected');
            expect(getNotice(root)).toContain('The books, or what the E-Bilanz states beside them, changed since it was filed. Correct it');
            // there is no default: it is required, and the review waits for it
            expect(getStep(root)).toBe('Review');
            expect(BookkeepingTestingUtilities.getText(getShownStep(root))).toContain(DETAILS_MISSING);

            await goToStep(fixture, root, 'Details');
            const preparation: HTMLElement = getElement(root, 'ngx-e-bilanz-preparation');
            const choice: string = BookkeepingTestingUtilities.getText(preparation.querySelector('ui-input-cards'));
            expect(choice).toContain('What the correction corrects');
            for (const option of ['Errors corrected', 'A choice changed', 'Both', 'Only more detail', 'Another correction']) {
                expect(choice).toContain(option);
            }
            expect(choice).toContain('Nothing was wrong, but a choice the law allows is made differently now');
            await click(fixture, getShownStep(root), 'Next');
            expect(getStep(root)).toBe('Details');
            expect(findRequests('POST', 'preview')).toEqual([]);

            const errors: HTMLInputElement | null | undefined = [...preparation.querySelectorAll('label')]
                .find(label => label.textContent.includes('Errors corrected'))
                ?.querySelector('input[type="radio"]');
            errors?.click();
            await BookkeepingTestingUtilities.renderAnswered(fixture);
            await goToStep(fixture, root, 'Send or file by hand');
            useFakeTimers();
            await click(fixture, getShownStep(root), 'Send as a test');
            await wait(fixture, 6000);

            const input: unknown = { accountingStandard: 'unified', fixedAssets: FIGURES, revisionStatus: 'corrected' };
            // previewed again once the test changed the E-Bilanz
            expect(findRequests('POST', 'preview')[0]?.body).toEqual(input);
            expect(findRequests('POST', 'preparation').map(request => request.body)).toEqual([input]);
            const correction: string | undefined = getRecords(root).find(row => row.startsWith('Prepared Corrects'));
            expect(correction).toContain('Prepared Corrects the record "Transmission" of 03/02/2026');
            expect(correction).toContain(': Errors corrected');
        });

        test('shows the records of a correction with the filing they correct', async () => {
            const [, root] = await render({ stage: 'correcting', transmitter: 'configured' });

            expect(getStep(root)).toBe('Send or file by hand');
            const filing: string | undefined = backend.getFilings().find(record => record.correctsFilingId != undefined)?.correctsFilingId ?? undefined;
            expect(backend.getFilings().find(record => record.id === filing)?.status).toBe('accepted');
            const records: string[] = getRecords(root);
            expect(records.at(-1)).toContain('Prepared Corrects the record "Transmission" of 03/02/2026');
            expect(records.at(-1)).toContain(': Errors corrected');
        });

        test('doesn\'t ask what a preparation corrects before the E-Bilanz is filed', async () => {
            const [, root] = await render({ stage: 'tested', transmitter: 'configured', booksChanged: true });

            expect(root.querySelector('ngx-e-bilanz-preparation ui-input-cards')).toBeNull();
        });
    });
});