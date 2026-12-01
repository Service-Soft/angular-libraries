import { HttpRequest } from '@angular/common/http';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EBilanzConfigChanges } from '@service-soft/ngx-bookkeeping/api';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { EBilanzFilingKind } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { FISCAL_YEAR_IDS } from '../fixtures/bookkeeping.fixtures';
import { DEPRECIATION_COLUMN, OFFICE_EQUIPMENT_POSITION, TRANSIT_POSITION } from '../fixtures/e-bilanz.fixtures';
import { FakeEBilanzBackendOptions } from '../fixtures/fake-e-bilanz-backend-options.model';
import { FakeEBilanzBackend } from '../fixtures/fake-e-bilanz-backend.model';
import { EBilanzComponent } from './e-bilanz.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-e-bilanz [canPrepare]="canPrepare()" [canTransmit]="canTransmit()" [canManage]="canManage()" />',
    imports: [EBilanzComponent]
})
class HostComponent {
    readonly canPrepare: WritableSignal<boolean> = signal(true);
    readonly canTransmit: WritableSignal<boolean> = signal(true);
    readonly canManage: WritableSignal<boolean> = signal(true);
}

@Component({
    selector: 'ngx-configured-host',
    template: '<ngx-e-bilanz />',
    imports: [EBilanzComponent]
})
class ConfiguredHostComponent {}

const UNIFIED: string = 'The commercial balance sheet, which is the tax balance sheet as well (Einheitsbilanz)';
const NO_TRANSMITTER: string = 'Sending isn\'t set up in this app. Download the file, file it with another program and mark it as filed here. '
    + 'To send from here, ask your administrator to set up sending.';
const CERTIFICATE_MISSING: string = 'Sending also needs the ELSTER certificate of the company, which isn\'t uploaded yet: upload it under ELSTER '
    + 'certificate.';
// what the api answers as the reason, which names what a developer sets up
const TECHNICAL_REASONS: string[] = ['EBilanzTransmitterInterface', 'E_BILANZ_TRANSMITTER_DI_VARIANT', 'The ELSTER certificate of the company and its PIN need'];
const STATE_URL: string = `/api/e-bilanz/fiscal-years/${FISCAL_YEAR_IDS.year2025}`;
const STEPS: string[] = ['Prepare', 'Review', 'Test', 'Send or file by hand'];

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
    host: typeof HostComponent | typeof ConfiguredHostComponent = HostComponent
): Promise<[ComponentFixture<unknown>, HTMLElement]> {
    backend = new FakeEBilanzBackend(options);
    TestBed.configureTestingModule({ providers: BookkeepingTestingUtilities.getEBilanzProviders(backend, config) });
    const fixture: ComponentFixture<unknown> = TestBed.createComponent(host);
    // the focus is only followed in the document
    document.body.append(fixture.nativeElement as HTMLElement);
    await BookkeepingTestingUtilities.renderAnswered(fixture);
    return [fixture, fixture.nativeElement as HTMLElement];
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

// what was sent that changes something or sends the E-Bilanz: everything but reading.
function findSent(): string[] {
    return backend.requests.filter(request => request.method !== 'GET').map(request => `${request.method} ${request.url}`);
}

async function click(fixture: ComponentFixture<unknown>, root: ParentNode, text: string): Promise<void> {
    FormTestingUtilities.click(root, text);
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

// the tabs of the E-Bilanz, not those of its content, which come after them.
function getTabs(root: HTMLElement): HTMLElement[] {
    return [...getElement(root, '[role="tablist"]').querySelectorAll<HTMLElement>('[role="tab"]')];
}

function getTab(root: HTMLElement): string {
    return getTabs(root).find(tab => tab.getAttribute('aria-selected') === 'true')?.textContent.trim() ?? '';
}

async function openTab(fixture: ComponentFixture<unknown>, root: HTMLElement, label: string): Promise<void> {
    const tab: HTMLElement | undefined = getTabs(root).find(candidate => candidate.textContent.trim() === label);
    if (tab == undefined) {
        throw new Error(`There is no tab "${label}".`);
    }
    tab.click();
    await BookkeepingTestingUtilities.renderAnswered(fixture);
}

function getTabPanel(root: HTMLElement, label: string): HTMLElement {
    const tab: HTMLElement | undefined = getTabs(root).find(candidate => candidate.textContent.trim() === label);
    return getElement(document, `#${CSS.escape(tab?.getAttribute('aria-controls') ?? '')}`);
}

// the name of the current step, or an empty string once every step is done.
function getStep(root: HTMLElement): string {
    const step: Element | null = root.querySelector('ui-stepper li[aria-current="step"]');
    return BookkeepingTestingUtilities.getText(step).replace(/^\d+ /, '');
}

function getDoneSteps(root: HTMLElement): string[] {
    return [...root.querySelectorAll('ui-stepper li')]
        .map(step => BookkeepingTestingUtilities.getText(step))
        .filter(text => text.endsWith(' completed'))
        .map(text => text.replace(' completed', ''));
}

// the content of the current step, which is its form.
function getShownStep(root: HTMLElement): HTMLElement {
    return getElement(root, 'ui-stepper ui-form:not([hidden])');
}

// goes on with the button of the current step until the step shows, or back to it by its name once it is done.
async function goToStep(fixture: ComponentFixture<unknown>, root: HTMLElement, label: string): Promise<void> {
    const done: HTMLButtonElement | undefined = [...root.querySelectorAll<HTMLButtonElement>('ui-stepper li button')]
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
    return getElement(getTabPanel(root, 'Filing'), 'div[tabindex="-1"]');
}

// previews the E-Bilanz with the balance sheet that is the tax balance sheet as well.
async function preview(fixture: ComponentFixture<unknown>, root: HTMLElement): Promise<void> {
    const preparation: HTMLElement = getElement(root, 'ngx-e-bilanz-preparation');
    await BookkeepingTestingUtilities.select(fixture, preparation, 'Balance sheet', UNIFIED);
    await click(fixture, preparation, 'Preview');
}

async function findDialog(): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        const opened: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
        if (opened == undefined) {
            throw new Error('No dialog is open.');
        }
        return opened;
    });
}

function getFindings(root: HTMLElement): string[] {
    return [...getShownStep(root).querySelectorAll('ngx-e-bilanz-findings li')].map(item => BookkeepingTestingUtilities.getText(item));
}

function findFindingLink(root: HTMLElement, subject: string): HTMLAnchorElement {
    const link: HTMLAnchorElement | undefined = [...getShownStep(root).querySelectorAll<HTMLAnchorElement>('ngx-e-bilanz-findings a')]
        .find(candidate => candidate.textContent.trim() === subject);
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
        for (const element of document.querySelectorAll('ui-dialog, ngx-host, ngx-configured-host')) {
            element.remove();
        }
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    test('shows the latest closed fiscal year, which is not prepared, with its deadline, its tabs and the step that prepares it', async () => {
        const [, root] = await render();

        expect(root.querySelector('ui-heading.text-headline')?.textContent.trim()).toBe('E-Bilanz 2025');
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Not prepared');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe('To be filed by 07/31/2026');
        expect(getTabs(root).map(tab => tab.textContent.trim())).toEqual(['Filing', 'Records', 'Account mappings', 'ELSTER certificate']);
        expect(getTab(root)).toBe('Filing');
        expect([...root.querySelectorAll('ui-stepper li')].map(step => BookkeepingTestingUtilities.getText(step)))
            .toEqual(['1 Prepare', '2 Review', '3 Test', '4 Send or file by hand']);
        expect(getStep(root)).toBe('Prepare');
        expect(getShownStep(root).querySelector('h3')?.textContent.trim()).toBe('Prepare');
        expect(BookkeepingTestingUtilities.getText(getTabPanel(root, 'Records'))).toContain('Nothing was prepared or filed yet.');
    });

    test('has no default balance sheet: the preview waits until the user chose one', async () => {
        const [fixture, root] = await render();
        const previewButton: HTMLButtonElement = findButton(getShownStep(root), 'Preview');

        expect(previewButton.disabled).toBe(true);
        expect(getDescription(previewButton)).toBe('Choose the balance sheet first.');
        // the button that goes on asks for it as well, and stays on the step
        await click(fixture, getShownStep(root), 'Next');

        expect(findRequests('POST', 'preview')).toEqual([]);
        expect(BookkeepingTestingUtilities.getText(getShownStep(root))).toContain('This field is required.');
        expect(getStep(root)).toBe('Prepare');
    });

    test('shows the findings of the preview, each naming its position and linking to it', async () => {
        const [fixture, root] = await render();

        await preview(fixture, root);

        expect(findRequests('POST', 'preview').map(request => request.body)).toEqual([{ accountingStandard: 'unified', fixedAssets: [] }]);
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
        // each links to what lets the user change it: the account to map, the row of a position, the figures of a row
        const targets: (HTMLElement | null)[] = [...getShownStep(root).querySelectorAll<HTMLAnchorElement>('ngx-e-bilanz-findings a')]
            .map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))));
        expect(targets.map(target => target?.closest('ngx-e-bilanz-account-mappings, ngx-e-bilanz-content, ngx-e-bilanz-preparation')?.localName))
            .toEqual(['ngx-e-bilanz-account-mappings', 'ngx-e-bilanz-content', 'ngx-e-bilanz-preparation', 'ngx-e-bilanz-content']);
        expect(BookkeepingTestingUtilities.getText(targets[0])).toContain('1360 Money in transit €250.00');
        expect(targets[2]?.localName).toBe('fieldset');
        // a preview with findings can't be prepared
        const prepare: HTMLButtonElement = findButton(getShownStep(root), 'Prepare');
        expect(prepare.disabled).toBe(true);
        expect(getDescription(prepare)).toBe('It can be prepared once it needs nothing more.');
    });

    test('opens the step or the tab of the element a finding links to, and moves the focus to it', async () => {
        const [fixture, root] = await render();
        await preview(fixture, root);

        // the account to map is in its tab
        await click(fixture, getShownStep(root), '1360');
        expect(getTab(root)).toBe('Account mappings');
        expect(document.activeElement?.textContent).toContain('1360 Money in transit');
        expect(getTabPanel(root, 'Account mappings').contains(document.activeElement)).toBe(true);

        // the row of a position is in its tab of the content of the review
        await openTab(fixture, root, 'Filing');
        findFindingLink(root, 'Bilanzsumme, Summe Aktiva').click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(getTab(root)).toBe('Filing');
        expect(getStep(root)).toBe('Review');
        expect(root.querySelector('ngx-e-bilanz-content [role="tab"][aria-selected="true"]')?.textContent.trim()).toBe('Balance sheet');
        expect(document.activeElement?.localName).toBe('tr');
        expect(document.activeElement?.textContent).toContain('bs.ass');

        // the figures of a row are in the step that prepares it, whatever tab of the content shows
        await click(fixture, getElement(root, 'ngx-e-bilanz-content'), 'Statement of changes in fixed assets');
        findFindingLink(root, 'Büroeinrichtung').click();
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(getStep(root)).toBe('Prepare');
        expect(document.activeElement?.localName).toBe('fieldset');
        expect(getShownStep(root).contains(document.activeElement)).toBe(true);

        // following a link sends nothing
        expect(findSent()).toEqual([`POST ${STATE_URL}/preview`]);
    });

    test('shows the positions with their accounts, and NIL for those the books don\'t state', async () => {
        const [fixture, root] = await render();

        await preview(fixture, root);

        const rows: string[] = [...root.querySelectorAll('ngx-e-bilanz-content table')[0]?.querySelectorAll('tbody tr') ?? []]
            .map(row => BookkeepingTestingUtilities.getText(row));
        expect(rows.slice(0, 7)).toEqual([
            'Bilanzsumme, Summe Aktiva bs.ass €13,200.00',
            'Anlagevermögen bs.ass.fixAss €1,800.00',
            'Immaterielle Vermögensgegenstände bs.ass.fixAss.intan NIL',
            'Sachanlagen bs.ass.fixAss.tan €1,800.00',
            'andere Anlagen, Betriebs- und Geschäftsausstattung bs.ass.fixAss.tan.otherEquipm €1,800.00',
            `Büroeinrichtung ${OFFICE_EQUIPMENT_POSITION} €1,800.00`,
            '0420 Office equipment €1,800.00'
        ]);
        const content: HTMLElement = getElement(root, 'ngx-e-bilanz-content');
        expect(BookkeepingTestingUtilities.getText(content)).toContain('A preview, as the books state it now. It isn\'t prepared.');
        expect(BookkeepingTestingUtilities.getText(content)).toContain('NIL marks a position the tax administration');
        expect([...content.querySelectorAll('[role="tab"]')].map(tab => tab.textContent.trim()))
            .toEqual(['Balance sheet', 'Income statement', 'Statement of changes in fixed assets']);
        expect([...content.querySelectorAll('caption')].map(caption => caption.textContent.trim()))
            .toEqual(['Balance sheet', 'Income statement', 'Statement of changes in fixed assets']);
    });

    test('indents the statement of changes in fixed assets by the row each is summed into', async () => {
        const [fixture, root] = await render();

        await preview(fixture, root);

        const table: Element | undefined = [...root.querySelectorAll('ngx-e-bilanz-content table')].at(-1);
        const headers: HTMLTableCellElement[] = [...table?.querySelectorAll<HTMLTableCellElement>('tbody th') ?? []];
        expect(headers.map(header => [header.childNodes[0]?.textContent?.trim(), [...header.classList].find(name => name.startsWith('ps-'))])).toEqual([
            ['Anlagevermögen', 'ps-3'],
            ['Sachanlagen', 'ps-7'],
            ['andere Anlagen, Betriebs- und Geschäftsausstattung', 'ps-11'],
            ['Büroeinrichtung', 'ps-15']
        ]);
        expect(BookkeepingTestingUtilities.getText(table?.querySelector('tbody tr:last-child')))
            .toBe(`Büroeinrichtung ${OFFICE_EQUIPMENT_POSITION} €0.00 €2,000.00 NIL €2,000.00 €0.00 NIL €0.00 NIL €2,000.00`);
    });

    test('asks for the figures the findings name, prepares exactly what was previewed once it needs nothing more, and opens the review', async () => {
        const [fixture, root] = await render();
        await preview(fixture, root);

        // the account money in transit is mapped to a position of its own
        await openTab(fixture, root, 'Account mappings');
        const mappings: HTMLElement = getElement(root, 'ngx-e-bilanz-account-mappings');
        await click(fixture, mappings, 'Map');
        expect(document.activeElement).toBe(FormTestingUtilities.findInput(mappings, 'position'));
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(mappings, 'position'), TRANSIT_POSITION);
        await click(fixture, mappings, 'Save the mapping');
        // eslint-disable-next-line unicorn/no-null -- the api takes null for a mapping without a credit position
        expect(backend.requests.find(request => request.method === 'PUT')?.body).toEqual({ position: TRANSIT_POSITION, creditPosition: null });
        expect(mappings.querySelector('p[role="status"]')?.textContent.trim())
            .toBe('1360 Money in transit was mapped. Preview the E-Bilanz again to see what it states now.');

        // the figures of the row the findings name are those the books don't state
        await openTab(fixture, root, 'Filing');
        await click(fixture, getShownStep(root), 'Preview');
        const preparation: HTMLElement = getElement(root, 'ngx-e-bilanz-preparation');
        expect([...preparation.querySelectorAll('fieldset label')].map(label => label.textContent.replace('*', '').trim())).toEqual([
            'Anschaffungs- und Herstellungskosten, Abgänge',
            'Abschreibungen, Sonderabschreibungen und sonstige Abzüge der Periode, planmäßige Abschreibung',
            'Zuschreibungen'
        ]);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(preparation, `${OFFICE_EQUIPMENT_POSITION}:${DEPRECIATION_COLUMN}`), '200');
        // a figure changed since the preview, so it is previewed again before it is prepared
        expect(getDescription(findButton(preparation, 'Prepare'))).toBe('Preview it first, with the balance sheet and the figures above.');
        await click(fixture, preparation, 'Preview');
        expect(getFindings(root)).toEqual([]);

        await click(fixture, preparation, 'Prepare');

        const figures: unknown = { accountingStandard: 'unified', fixedAssets: [{ position: OFFICE_EQUIPMENT_POSITION, values: [{ column: DEPRECIATION_COLUMN, amount: '200.00' }] }] };
        expect(findRequests('POST', 'preview').at(-1)?.body).toEqual(figures);
        expect(findRequests('POST', 'preparation').map(request => request.body)).toEqual([figures]);
        const message: HTMLElement = getMessage(root);
        expect(BookkeepingTestingUtilities.getText(message)).toBe('The E-Bilanz was prepared. Review it, then send it as a test or file it by hand.');
        expect(document.activeElement).toBe(message);
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Prepared');
        expect(getStep(root)).toBe('Review');
        expect(BookkeepingTestingUtilities.getText(getShownStep(root))).toContain('As prepared on 03/02/2026');
        expect(BookkeepingTestingUtilities.getText(getTabPanel(root, 'Records').querySelector('tbody'))).toContain('Prepared');
    });

    test('opens a step once the one before is done: the review only once the E-Bilanz is prepared', async () => {
        const [fixture, root] = await render();
        await preview(fixture, root);

        await click(fixture, getShownStep(root), 'Next');

        expect(getStep(root)).toBe('Prepare');
        expect(BookkeepingTestingUtilities.getText(getMessage(root))).toBe('Prepare the E-Bilanz first.');
        expect(findSent()).toEqual([`POST ${STATE_URL}/preview`]);
    });

    test.each<[string, FakeEBilanzBackendOptions, string]>([
        ['not prepared, at preparing it', {}, 'Prepare'],
        ['prepared, at reviewing it', { stage: 'prepared', transmitter: 'configured' }, 'Review'],
        ['tested, at sending it', { stage: 'tested', transmitter: 'configured' }, 'Send or file by hand'],
        ['prepared before the books changed, at preparing it again', { stage: 'tested', transmitter: 'configured', booksChanged: true }, 'Prepare']
    ])('opens the E-Bilanz %s', async (_, options, step) => {
        const [, root] = await render(options);

        expect(getStep(root)).toBe(step);
        expect(getDoneSteps(root)).toEqual(STEPS.slice(0, STEPS.indexOf(step)));
    });

    test('shows every step as done once the E-Bilanz is filed, with how it was filed', async () => {
        const [, root] = await render({ stage: 'transmitted', transmitter: 'configured' });

        expect(getStep(root)).toBe('');
        expect(getDoneSteps(root)).toEqual(STEPS);
        expect(root.querySelector('ui-stepper ui-form:not([hidden])')).toBeNull();
        const summary: string = BookkeepingTestingUtilities.getText(getTabPanel(root, 'Filing').querySelector('ui-callout'));
        expect(summary).toContain('The E-Bilanz was sent to the tax administration on 03/02/2026');
        expect(summary).toContain('and accepted, with the ticket ET-2025-0005.');
        expect(summary).toContain('To correct it, reopen the fiscal year, post the corrections and close it again.');
    });

    test('disables sending and sending as a test with plain words while no transmitter is configured', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'missing' }, {}, HostComponent);
        const host: HostComponent | undefined = fixture.componentInstance instanceof HostComponent ? fixture.componentInstance : undefined;
        // to a user who doesn't upload the certificate, sending isn't set up, whatever it lacks
        host?.canManage.set(false);
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        await goToStep(fixture, root, 'Test');
        const testButton: HTMLButtonElement = findButton(getShownStep(root), 'Send as a test');
        expect(testButton.disabled).toBe(true);
        expect(getDescription(testButton)).toBe(NO_TRANSMITTER);
        await goToStep(fixture, root, 'Send or file by hand');
        const transmit: HTMLButtonElement = findButton(getShownStep(root), 'Send to the tax administration');
        expect(transmit.disabled).toBe(true);
        expect(getDescription(transmit)).toBe(NO_TRANSMITTER);
        for (const reason of TECHNICAL_REASONS) {
            expect(BookkeepingTestingUtilities.getText(root)).not.toContain(reason);
        }
        // filing by hand works without one
        expect(findButton(getShownStep(root), 'Mark as filed by hand').disabled).toBe(false);
        expect(findButton(getShownStep(root), 'Download XBRL (.xbrl)').disabled).toBe(false);
    });

    test('says that sending needs the certificate as well, to a user who uploads it, without the reason of the api', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'no-certificate' });

        await goToStep(fixture, root, 'Test');

        expect(getDescription(findButton(getShownStep(root), 'Send as a test'))).toBe(`${NO_TRANSMITTER} ${CERTIFICATE_MISSING}`);
        for (const reason of TECHNICAL_REASONS) {
            expect(BookkeepingTestingUtilities.getText(root)).not.toContain(reason);
        }
    });

    test('files it by hand without a test and without a transmitter: downloads it and marks it as filed', async () => {
        vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:export'), revokeObjectURL: vi.fn() }));
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'missing' });

        // the test is left out, its button disabled
        await goToStep(fixture, root, 'Test');
        await click(fixture, getShownStep(root), 'Next');
        expect(getStep(root)).toBe('Send or file by hand');
        await click(fixture, getShownStep(root), 'Download XBRL (.xbrl)');
        findButton(getShownStep(root), 'Mark as filed by hand').click();
        const dialog: HTMLDialogElement = await findDialog();
        await attachFile(fixture, dialog, new File(['%PDF-1.7'], 'protocol-2025.pdf', { type: 'application/pdf' }));
        FormTestingUtilities.click(dialog, 'Mark as filed');
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        expect(findSent()).toEqual([`POST ${STATE_URL}/manual-filing`]);
        expect(backend.requests.filter(request => request.url.endsWith('/export'))).toHaveLength(1);
        expect(backend.getFilings().map(record => record.kind)).toEqual([EBilanzFilingKind.PREPARED, EBilanzFilingKind.MANUAL_FILING]);
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
        expect(getDoneSteps(root)).toEqual(STEPS);
        expect(BookkeepingTestingUtilities.getText(getTabPanel(root, 'Filing').querySelector('ui-callout')))
            .toContain('The E-Bilanz was marked as filed by hand on 03/02/2026');
    });

    test('sends nothing by itself: not when it loads, also once it could be sent for real, and not when going to a step or a tab', async () => {
        const [fixture, root] = await render({ stage: 'tested', transmitter: 'configured' });
        await new Promise(resolve => setTimeout(resolve, 50));
        await BookkeepingTestingUtilities.renderAnswered(fixture);
        expect(findSent()).toEqual([]);

        for (const step of ['Prepare', 'Review', 'Test', 'Send or file by hand', 'Review']) {
            await goToStep(fixture, root, step);
        }
        await click(fixture, getElement(root, 'ngx-e-bilanz-content'), 'Income statement');
        for (const tab of ['Records', 'Account mappings', 'ELSTER certificate', 'Filing']) {
            await openTab(fixture, root, tab);
            expect(getTab(root)).toBe(tab);
        }
        // the button of the last step shows the records
        await goToStep(fixture, root, 'Send or file by hand');
        await click(fixture, getShownStep(root), 'Show the records');
        expect(getTab(root)).toBe('Records');
        expect(document.activeElement?.textContent.trim()).toBe('Records');

        expect(findSent()).toEqual([]);
    });

    test('disables sending for real until a test of the same content was accepted, which opens the last step', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'configured' });
        const transmit: HTMLButtonElement = findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send to the tax administration');
        expect(transmit.disabled).toBe(true);
        expect(getDescription(transmit)).toBe('Send it as a test first: it can be sent for real once a test of the same content was accepted.');

        useFakeTimers();
        await goToStep(fixture, root, 'Test');
        await click(fixture, getShownStep(root), 'Send as a test');
        expect(findRequests('POST', 'test-transmission')).toHaveLength(1);
        await wait(fixture, 6000);

        const message: HTMLElement = getMessage(root);
        expect(BookkeepingTestingUtilities.getText(message)).toBe('The test was accepted. The E-Bilanz can be sent for real now.');
        expect(document.activeElement).toBe(message);
        expect(getStep(root)).toBe('Send or file by hand');
        expect(findButton(getShownStep(root), 'Send to the tax administration').disabled).toBe(false);
        // the test sent nothing for real
        expect(findRequests('POST', 'transmission')).toEqual([]);
    });

    test('shows what the tax administration answered when it refuses a test, and keeps sending for real disabled', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'configured', transmissionOutcome: 'refused' });

        useFakeTimers();
        await goToStep(fixture, root, 'Test');
        await click(fixture, getShownStep(root), 'Send as a test');
        await wait(fixture, 6000);

        expect(BookkeepingTestingUtilities.getText(getMessage(root).querySelector('[role="alert"]')))
            .toBe('Error The test was refused. The tax administration answered: Die Steuernummer 1121081508150 ist für das Finanzamt 1121 ungültig.');
        expect(getStep(root)).toBe('Test');
        expect(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send to the tax administration').disabled).toBe(true);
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
            + 'of changes in fixed assets. Its balance sheet: The commercial balance sheet, which is the tax balance sheet as well (Einheitsbilanz).');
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
        const rows: string[] = [...getTabPanel(root, 'Records').querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row));
        // the record each transmission started with, and the one of its result
        expect(rows.map(row => row.split(' ')[0])).toEqual(['Prepared', 'Test', 'Test', 'Transmission', 'Transmission']);
        expect(rows[3]).toContain('Started');
        expect(rows[4]).toContain('ET-2025-0005 Accepted');
        expect(rows[4]).toContain('Download transmission-protocol-2025.pdf');
        // once it is filed, it isn't sent or filed again
        await goToStep(fixture, root, 'Send or file by hand');
        expect(getDescription(findButton(getShownStep(root), 'Send to the tax administration'))).toBe('The E-Bilanz is filed as it was prepared.');
        expect(findButton(getShownStep(root), 'Mark as filed by hand').disabled).toBe(true);
    });

    test('downloads the export of each exporter under the name the api gives it', async () => {
        // jsdom has no object urls, which saving a file in the browser takes, and doesn't follow links.
        vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:export'), revokeObjectURL: vi.fn() }));
        const saved: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function(this: HTMLAnchorElement) {
            saved.push(this.download);
        });
        const [fixture, root] = await render({ stage: 'prepared' });

        await goToStep(fixture, root, 'Send or file by hand');
        await click(fixture, getShownStep(root), 'Download XBRL (.xbrl)');

        expect(backend.requests.filter(request => request.url.endsWith('/export')).map(request => request.params.get('exporter'))).toEqual(['xbrl']);
        expect(saved).toEqual(['e-bilanz-2025-01-01-2025-12-31.xbrl']);
    });

    test('disables the download with plain words while the app can\'t write the E-Bilanz as a file', async () => {
        const [fixture, root] = await render({ stage: 'prepared', exporters: [] });

        await goToStep(fixture, root, 'Send or file by hand');

        const button: HTMLButtonElement = findButton(getShownStep(root), 'Download the E-Bilanz');
        expect(button.disabled).toBe(true);
        expect(getDescription(button)).toBe('It can\'t be downloaded: this app can\'t write the E-Bilanz as a file. To download it, ask your administrator '
            + 'to set up the download.');
    });

    test('marks it as filed by hand only with the protocol', async () => {
        const [fixture, root] = await render({ stage: 'prepared' });
        await goToStep(fixture, root, 'Send or file by hand');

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

        const sent: unknown = findRequests('POST', 'manual-filing')[0]?.body;
        expect(sent instanceof FormData && sent.get('protocol')).toEqual(protocol);
        expect(BookkeepingTestingUtilities.getText(getMessage(root))).toBe('The E-Bilanz was marked as filed by hand.');
        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed');
        expect(BookkeepingTestingUtilities.getText(getTabPanel(root, 'Records').querySelector('tbody tr:last-child'))).toContain('Filed by hand');
    });

    test('uploads the certificate with its PIN, which it never shows again, and can send then', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'no-certificate' });
        await openTab(fixture, root, 'ELSTER certificate');
        const certificate: HTMLElement = getElement(root, 'ngx-e-bilanz-certificate');
        expect(BookkeepingTestingUtilities.getText(certificate)).toContain('No certificate is uploaded.');

        const file: File = new File(['pfx'], 'acme.pfx', { type: 'application/x-pkcs12' });
        await attachFile(fixture, certificate, file);
        await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(certificate, 'pin'), '123456');
        await click(fixture, certificate, 'Upload the certificate');

        const sent: unknown = backend.requests.find(request => request.method === 'PUT')?.body;
        expect(sent instanceof FormData && [sent.get('certificate'), sent.get('pin')]).toEqual([file, '123456']);
        expect(FormTestingUtilities.findInput(certificate, 'pin')?.value).toBe('');
        expect(BookkeepingTestingUtilities.getText(certificate)).not.toContain('123456');
        expect(BookkeepingTestingUtilities.getText(certificate)).toContain('A certificate was uploaded on 03/02/2026');
        expect(findButton(getElement(root, 'ngx-e-bilanz-test'), 'Send as a test').disabled).toBe(false);
    });

    test('hides what the user may not do, and still previews', async () => {
        const [fixture, root] = await render({ stage: 'prepared', transmitter: 'configured' });
        const host: HostComponent | undefined = fixture.componentInstance instanceof HostComponent ? fixture.componentInstance : undefined;
        host?.canPrepare.set(false);
        host?.canTransmit.set(false);
        host?.canManage.set(false);
        await BookkeepingTestingUtilities.renderAnswered(fixture);

        expect(getTabs(root).map(tab => tab.textContent.trim())).toEqual(['Filing', 'Records']);
        expect(root.querySelector('ngx-e-bilanz-account-mappings, ngx-e-bilanz-certificate, ngx-e-bilanz-test, ngx-e-bilanz-filing')).toBeNull();
        expect(findButtonTexts(root)).not.toContain('Prepare');
        for (const step of ['Test', 'Send or file by hand']) {
            await goToStep(fixture, root, step);
            expect(BookkeepingTestingUtilities.getText(getShownStep(root)))
                .toContain('You may read the E-Bilanz, but not send it, download it or mark it as filed.');
        }

        await goToStep(fixture, root, 'Prepare');
        await preview(fixture, root);
        expect(findRequests('POST', 'preview')).toHaveLength(1);
        expect(BookkeepingTestingUtilities.getText(getElement(root, 'ngx-e-bilanz-content'))).toContain('A preview, as the books state it now. It isn\'t prepared.');
        // a finding about an account has no link while the account mappings don't show
        expect(root.querySelectorAll('ngx-e-bilanz-findings a')).toHaveLength(0);
    });

    test('takes the permissions from the config of the E-Bilanz while the inputs aren\'t set', async () => {
        const [fixture, root] = await render({ stage: 'prepared' }, { canTransmit: true }, ConfiguredHostComponent);

        expect(findButton(getElement(root, 'ngx-e-bilanz-test'), 'Send as a test')).toBeDefined();
        await goToStep(fixture, root, 'Send or file by hand');
        expect(findButtonTexts(getShownStep(root))).not.toContain('Download XBRL (.xbrl)');
        expect(findButtonTexts(getShownStep(root))).toContain('Mark as filed by hand');
        expect(getTabs(root).map(tab => tab.textContent.trim())).toEqual(['Filing', 'Records']);
    });

    test('goes back to preparing it, saying why, once the books changed since it was prepared', async () => {
        const [, root] = await render({ stage: 'tested', transmitter: 'configured', booksChanged: true });

        expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Prepared before the books changed');
        expect(getStep(root)).toBe('Prepare');
        expect(BookkeepingTestingUtilities.getText(getTabPanel(root, 'Filing').querySelector('ui-callout')))
            .toContain('The books changed since the E-Bilanz was prepared. Prepare it again.');
        expect(getDescription(findButton(getElement(root, 'ngx-e-bilanz-filing'), 'Send to the tax administration')))
            .toBe('The books changed since the E-Bilanz was prepared. Prepare it again.');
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
            expect(findButton(getElement(root, 'ngx-e-bilanz-test'), 'Send as a test').disabled).toBe(true);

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
            expect(findButton(getElement(root, 'ngx-e-bilanz-test'), 'Send as a test').disabled).toBe(false);

            findButton(warning, 'Mark as filed by hand').click();
            const dialog: HTMLDialogElement = await findDialog();
            await attachFile(fixture, dialog, new File(['%PDF-1.7'], 'elster-2025.pdf', { type: 'application/pdf' }));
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
            const preparation: HTMLElement = getElement(root, 'ngx-e-bilanz-preparation');

            expect(root.querySelector('ui-badge')?.textContent.trim()).toBe('Filed, being corrected');
            expect(getStep(root)).toBe('Prepare');
            expect(BookkeepingTestingUtilities.getText(getTabPanel(root, 'Filing').querySelector('ui-callout')))
                .toContain('The books, or what the E-Bilanz states beside them, changed since it was filed. Prepare a correction');
            const choice: string = BookkeepingTestingUtilities.getText(preparation.querySelector('ui-input-cards'));
            expect(choice).toContain('What the correction corrects');
            for (const option of ['Errors corrected', 'A choice changed', 'Both', 'Only more detail', 'Another correction']) {
                expect(choice).toContain(option);
            }
            expect(choice).toContain('Nothing was wrong, but a choice the law allows is made differently now');
            // there is no default: it is required, and the preview waits for it
            const previewButton: HTMLButtonElement = findButton(preparation, 'Preview');
            expect(previewButton.disabled).toBe(true);
            expect(getDescription(previewButton)).toBe('Choose what the correction corrects first.');
            await click(fixture, getShownStep(root), 'Next');
            expect(getStep(root)).toBe('Prepare');

            const errors: HTMLInputElement | null | undefined = [...preparation.querySelectorAll('label')]
                .find(label => label.textContent.includes('Errors corrected'))
                ?.querySelector('input[type="radio"]');
            errors?.click();
            await BookkeepingTestingUtilities.renderAnswered(fixture);
            await click(fixture, preparation, 'Preview');
            await click(fixture, preparation, 'Prepare');

            const input: unknown = {
                accountingStandard: 'unified',
                fixedAssets: [{ position: OFFICE_EQUIPMENT_POSITION, values: [{ column: DEPRECIATION_COLUMN, amount: '200.00' }] }],
                revisionStatus: 'corrected'
            };
            expect(findRequests('POST', 'preview').map(request => request.body)).toEqual([input]);
            expect(findRequests('POST', 'preparation').map(request => request.body)).toEqual([input]);
            expect(getStep(root)).toBe('Review');
            const records: string[] = [...getTabPanel(root, 'Records').querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row));
            expect(records.at(-1)).toContain('Prepared Corrects the record "Transmission" of 03/02/2026');
            expect(records.at(-1)).toContain(': Errors corrected');
        });

        test('shows the records of a correction with the filing they correct', async () => {
            const [fixture, root] = await render({ stage: 'correcting', transmitter: 'configured' });

            expect(getStep(root)).toBe('Review');
            await openTab(fixture, root, 'Records');

            const filing: string | undefined = backend.getFilings().find(record => record.correctsFilingId != undefined)?.correctsFilingId ?? undefined;
            expect(backend.getFilings().find(record => record.id === filing)?.status).toBe('accepted');
            const records: string[] = [...getTabPanel(root, 'Records').querySelectorAll('tbody tr')].map(row => BookkeepingTestingUtilities.getText(row));
            expect(records.at(-1)).toContain('Prepared Corrects the record "Transmission" of 03/02/2026');
            expect(records.at(-1)).toContain(': Errors corrected');
        });

        test('doesn\'t ask what a preparation corrects before the E-Bilanz is filed', async () => {
            const [, root] = await render({ stage: 'tested', transmitter: 'configured', booksChanged: true });

            expect(root.querySelector('ngx-e-bilanz-preparation ui-input-cards')).toBeNull();
        });
    });
});