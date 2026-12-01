import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookkeepingDayUtilities, provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { FormTestingUtilities } from 'testing/form';
import { beforeEach, describe, expect, test } from 'vitest';
import { ErrorResponseBody, JournalEntryDetailsModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
// the api answers the entry it posted, whose lines the spec doesn't read: any entry of the fixtures does.
import { ACCOUNT_IDS, BOOKKEEPING_BASE_URL, INVOICE_REVERSAL, toJson } from '../fixtures/bookkeeping.fixtures';
import { JournalEntryFormComponent } from './journal-entry-form.component';

@Component({
    selector: 'ngx-host',
    template: '<ngx-journal-entry-form (posted)="posted.set($event)" />',
    imports: [JournalEntryFormComponent]
})
class HostComponent {
    readonly posted: WritableSignal<JournalEntryDetailsModel | undefined> = signal(undefined);
}

/**
 * What a line of the spec types: its account and its amounts.
 */
type TypedLine = [account: string, debit: string, credit: string];

async function render(): Promise<[ComponentFixture<HostComponent>, HTMLElement]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await BookkeepingTestingUtilities.settle(fixture, BookkeepingTestingUtilities.getBookAnswers());
    return [fixture, fixture.nativeElement as HTMLElement];
}

function getLines(root: HTMLElement): HTMLFieldSetElement[] {
    return [...root.querySelectorAll<HTMLFieldSetElement>('fieldset fieldset')];
}

// fills in the text and the lines like a user does, an empty amount left as it is.
async function fill(fixture: ComponentFixture<HostComponent>, root: HTMLElement, lines: TypedLine[]): Promise<void> {
    await BookkeepingTestingUtilities.type(fixture, FormTestingUtilities.findInput(root, 'text'), 'Rent April');
    for (const [index, [account, debit, credit]] of lines.entries()) {
        if (getLines(root).length <= index) {
            FormTestingUtilities.click(root, 'Add a line');
            await fixture.whenStable();
        }
        const line: HTMLFieldSetElement | undefined = getLines(root)[index];
        await BookkeepingTestingUtilities.choose(fixture, line?.querySelector('ui-input-autocomplete input'), account);
        const [debitInput, creditInput] = [...line?.querySelectorAll<HTMLInputElement>('ui-input-number input') ?? []];
        if (debit) {
            await BookkeepingTestingUtilities.type(fixture, debitInput, debit);
        }
        if (credit) {
            await BookkeepingTestingUtilities.type(fixture, creditInput, credit);
        }
    }
}

async function submit(fixture: ComponentFixture<HostComponent>, root: HTMLElement): Promise<void> {
    FormTestingUtilities.click(root, 'Post entry');
    await fixture.whenStable();
    TestBed.tick();
}

describe('JournalEntryFormComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
        });
    });

    test('shows the sums of both sides and their difference while the user types', async () => {
        const [fixture, root] = await render();

        await fill(fixture, root, [['4210 Rent', '1200', ''], ['1200 Bank', '', '1000']]);

        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe('Debits €1,200.00 Credits €1,000.00 Difference €200.00');
        // a closed account takes no postings, so it is no option
        const options: string[] = [...document.querySelectorAll('[role="option"]')].map(option => option.textContent.trim());
        expect(options).not.toContain('4211 Rent of the old office');
    });

    test('refuses an unbalanced entry without sending it, and says why at the button that adds a line', async () => {
        const [fixture, root] = await render();
        await fill(fixture, root, [['4210 Rent', '1200', ''], ['1200 Bank', '', '1000']]);

        await submit(fixture, root);

        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        const error: HTMLElement | null = root.querySelector('[id^="ngx-journal-entry-form-"]');
        expect(error?.textContent.trim()).toBe('The debits and the credits differ by €200.00. An entry is posted once both are equal.');
        const addLine: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(button => button.textContent.trim() === 'Add a line');
        expect(addLine?.getAttribute('aria-describedby')).toBe(error?.id);
        expect(document.activeElement).toBe(addLine);
    });

    test('refuses a line with an amount on both sides', async () => {
        const [fixture, root] = await render();
        await fill(fixture, root, [['4210 Rent', '1200', '1200'], ['1200 Bank', '', '1200']]);

        await submit(fixture, root);

        TestBed.inject(HttpTestingController).expectNone(({ method }) => method === 'POST');
        expect(BookkeepingTestingUtilities.getText(getLines(root)[0])).toContain('Enter either a debit or a credit, not both.');
    });

    test('posts a balanced entry with its amounts in the minor units of the currency, and starts over', async () => {
        const [fixture, root] = await render();
        await fill(fixture, root, [['4210 Rent', '1000', ''], ['1200 Bank', '', '1190'], ['1400 Receivables', '190', '']]);

        await submit(fixture, root);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries` });
        const today: string = BookkeepingDayUtilities.resolveToday().toISOString();
        expect(toJson(request.request.body)).toEqual({
            documentDate: today,
            postingDate: today,
            // eslint-disable-next-line unicorn/no-null -- the api takes null for an entry without a document number
            documentReference: null,
            text: 'Rent April',
            lines: [
                { accountId: ACCOUNT_IDS.rent, debit: '1000.00' },
                { accountId: ACCOUNT_IDS.bank, credit: '1190.00' },
                { accountId: ACCOUNT_IDS.receivables, debit: '190.00' }
            ]
        });
        request.flush(toJson(INVOICE_REVERSAL));
        await BookkeepingTestingUtilities.settle(fixture, {});

        expect(fixture.componentInstance.posted()?.entry.sequence).toBe(5);
        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'))).toBe('Success Entry 5 was posted.');
        expect(document.activeElement).toBe(root.querySelector('[role="status"] > div'));
        expect(FormTestingUtilities.findInput(root, 'text')?.value).toBe('');
        expect(getLines(root)).toHaveLength(2);
    });

    test('shows the message of the api when it refuses the entry', async () => {
        const [fixture, root] = await render();
        await fill(fixture, root, [['4210 Rent', '1200', ''], ['1200 Bank', '', '1200']]);

        await submit(fixture, root);
        const message: string = 'The posting day falls into the closed fiscal year 2025.';
        const body: ErrorResponseBody = { status: 409, name: 'ConflictError', message, paragraphs: [message] };
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: `${BOOKKEEPING_BASE_URL}/entries` })
            .flush(body, { status: 409, statusText: 'Conflict' });
        await BookkeepingTestingUtilities.settle(fixture, {});

        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe(`Error ${message}`);
        expect(FormTestingUtilities.findInput(root, 'text')?.value).toBe('Rent April');
    });
});
