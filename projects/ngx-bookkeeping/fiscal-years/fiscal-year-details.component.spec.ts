import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { describe, expect, test } from 'vitest';
import { BookkeepingConformanceFormModel, FiscalYearModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_CONFORMANCE_FORM,
    ACCOUNT_IDS,
    BOOKKEEPING_BASE_URL,
    CONFORMANCE_FORMS,
    ENTRY_IDS,
    ENTRY_PAGE_2026,
    FISCAL_YEAR_2026,
    ENTRY_CONFORMANCE_FORM,
    toJson } from '../fixtures/bookkeeping.fixtures';
import { FiscalYearDetailsComponent } from './fiscal-year-details.component';

const ENTRY_URL: string = `${BOOKKEEPING_BASE_URL}/entries/${ENTRY_IDS.invoice}`;

@Component({
    template: '<ngx-fiscal-year-details [fiscalYear]="fiscalYear" [forms]="forms()" [headingLevel]="2" />',
    imports: [FiscalYearDetailsComponent]
})
class HostComponent {
    readonly fiscalYear: FiscalYearModel = {
        ...FISCAL_YEAR_2026,
        conformanceValues: { 'hgb-corporation': { averageEmployees: 2.5 }, 'claim-waivers': { waivedEntryId: ENTRY_IDS.invoice }, 'rent-check': { rentAccountId: ACCOUNT_IDS.oldRent } }
    };

    readonly forms: WritableSignal<BookkeepingConformanceFormModel[]> = signal(CONFORMANCE_FORMS);
}

// shows the details of 2026 with the forms given, and answers the entry they name, returning the requests.
async function render(forms: BookkeepingConformanceFormModel[]): Promise<[HTMLElement, TestRequest[]]> {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.forms.set(forms);
    const requests: TestRequest[] = await BookkeepingTestingUtilities.settle(fixture, {
        ...BookkeepingTestingUtilities.getBookAnswers(),
        [`GET ${ENTRY_URL}`]: { status: 200, body: toJson(ENTRY_PAGE_2026.items.find(({ entry }) => entry.id === ENTRY_IDS.invoice)) }
    });
    await BookkeepingTestingUtilities.render(fixture);
    return [fixture.nativeElement as HTMLElement, requests];
}

describe('FiscalYearDetailsComponent', () => {
    test('shows a value naming an entry by what the entry is called, which it loads by its id', async () => {
        const [root, requests] = await render([...CONFORMANCE_FORMS, ENTRY_CONFORMANCE_FORM]);

        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list'))).toBe(
            `Average number of employees 2.5 Entry of the waiver Entry 4 · 03/10/2026 · Invoice RE-2026-0001 to Example Ltd. rentAccountId ${ACCOUNT_IDS.oldRent}`
        );
        expect(requests.map(request => request.request.url)).toEqual([ENTRY_URL]);
    });

    test('shows a value naming an account by its number and name, also a closed one', async () => {
        const [root, requests] = await render([...CONFORMANCE_FORMS, ACCOUNT_CONFORMANCE_FORM]);

        expect(BookkeepingTestingUtilities.getText(root.querySelector('ui-data-list')))
            .toContain('Account of the rent 4211 Rent of the old office');
        expect(requests.map(request => request.request.url)).toEqual([`${BOOKKEEPING_BASE_URL}/accounts`]);
    });

    test('loads neither entries nor accounts while no form names one', async () => {
        const [, requests] = await render(CONFORMANCE_FORMS);

        expect(requests).toEqual([]);
    });
});