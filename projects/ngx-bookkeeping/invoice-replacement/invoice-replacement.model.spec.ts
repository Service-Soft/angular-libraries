import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL } from '../fixtures/bookkeeping.fixtures';
import { InvoiceReplacement } from './invoice-replacement.model';
import { InvoiceReplacementUtilities } from './invoice-replacement.utilities';

const REPLACES_LABEL: string = 'The invoice replaces';
const NUMBERS_LABEL: string = 'Numbers of the replaced invoices';

let root: HTMLElement | undefined;

async function render(offeredNumbers: string[]): Promise<[ComponentFixture<EntityFormComponent<InvoiceReplacement>>, HTMLElement]> {
    TestBed.configureTestingModule({ providers: [provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })] });
    const fixture: ComponentFixture<EntityFormComponent<InvoiceReplacement>> = TestBed.createComponent(EntityFormComponent<InvoiceReplacement>);
    fixture.componentRef.setInput('entity', InvoiceReplacement);
    fixture.componentRef.setInput('value', { offeredNumbers });
    const element: HTMLElement = fixture.nativeElement as HTMLElement;
    root = element;
    document.body.append(element);
    await fixture.whenStable();
    return [fixture, element];
}

afterEach(() => root?.remove());

describe('InvoiceReplacement', () => {
    test('asks for one of the cancelled invoices offered, or none, and names no others', async () => {
        const [fixture, element] = await render(['RE-2026-0009', 'RE-2026-0012']);

        await BookkeepingTestingUtilities.select(fixture, element, REPLACES_LABEL, 'RE-2026-0012');

        expect(InvoiceReplacementUtilities.resolveNumbers(fixture.componentInstance.value())).toEqual(['RE-2026-0012']);
        expect(BookkeepingTestingUtilities.getText(element)).not.toContain(NUMBERS_LABEL);
    });

    test('asks for the numbers once it replaces several, or another one', async () => {
        const [fixture, element] = await render(['RE-2026-0009']);

        await BookkeepingTestingUtilities.select(fixture, element, REPLACES_LABEL, 'Several, or another one');

        // the code of the field loads only once it shows
        await vi.waitFor(async () => {
            await BookkeepingTestingUtilities.render(fixture);
            expect(BookkeepingTestingUtilities.getText(element)).toContain(NUMBERS_LABEL);
        }, { timeout: 5000 });
        expect(InvoiceReplacementUtilities.resolveNumbers(fixture.componentInstance.value())).toBeUndefined();
    });
});
