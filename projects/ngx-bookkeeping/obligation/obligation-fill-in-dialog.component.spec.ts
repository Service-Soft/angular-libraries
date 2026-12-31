import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { DIALOG_DATA } from '@service-soft/ui/dialog';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { BookkeepingObligationFillInModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL } from '../fixtures/bookkeeping.fixtures';
import { ObligationFillInDialogData } from './obligation-fill-in-dialog-data.model';
import { ObligationFillInDialogComponent } from './obligation-fill-in-dialog.component';

const FILL_IN: BookkeepingObligationFillInModel = {
    title: 'Gewerbesteuererklärung 2025',
    hint: 'In Mein ELSTER unter „Formulare & Leistungen“: die Gewerbesteuererklärung 2025.',
    warning: 'Die Zeilen sind nicht mit Mein ELSTER abgeglichen.',
    sections: [
        {
            form: 'GewSt 1 A',
            title: 'Ermittlung des Gewerbeertrags',
            fields: [
                {
                    line: '39',
                    code: '10',
                    label: 'Gewinn aus Gewerbebetrieb',
                    value: '20000',
                    note: 'Die Einkünfte aus Gewerbebetrieb.',
                    // eslint-disable-next-line unicorn/no-null -- the api sends null for a value it has none of
                    transmissionId: null
                }
            ]
        },
        {
            form: 'Ohne bekannte Zeile',
            title: 'Werte, deren Feld nicht bekannt ist',
            // eslint-disable-next-line unicorn/no-null -- the api sends null for a value it has none of
            fields: [{ line: null, code: null, label: 'Abgezogener Gewerbeverlust', value: '3000', note: null, transmissionId: null }]
        }
    ],
    checks: [{ label: 'Steuermessbetrag (3,5 %)', value: '595,00' }]
};

/**
 * The texts the clipboard of the browser was handed.
 */
let copied: string[];

describe('ObligationFillInDialogComponent', () => {
    beforeEach(() => {
        copied = [];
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
    });

    afterEach(() => {
        Reflect.deleteProperty(navigator, 'clipboard');
    });

    async function render(): Promise<[ComponentFixture<ObligationFillInDialogComponent>, HTMLElement]> {
        const data: ObligationFillInDialogData = { guide: FILL_IN };
        TestBed.configureTestingModule({
            providers: [provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }), { provide: DIALOG_DATA, useValue: data }]
        });
        const fixture: ComponentFixture<ObligationFillInDialogComponent> = TestBed.createComponent(ObligationFillInDialogComponent);
        await BookkeepingTestingUtilities.render(fixture);
        return [fixture, fixture.nativeElement as HTMLElement];
    }

    function getStatus(root: HTMLElement): string {
        return BookkeepingTestingUtilities.getText(root.querySelector('[role="status"]'));
    }

    test('shows the warning of the api, each field by its line with its value, and the values to compare', async () => {
        const [, root] = await render();

        const text: string = BookkeepingTestingUtilities.getText(root);
        expect(text).toContain('Check before you submit');
        expect(text).toContain('Die Zeilen sind nicht mit Mein ELSTER abgeglichen.');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('h3'))).toBe('GewSt 1 A: Ermittlung des Gewerbeertrags');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('li'))).toContain('Line 39 · Code 10');
        expect(BookkeepingTestingUtilities.getText(root.querySelector('li'))).toContain('20000');
        // a value the forms ask for, whose line isn't known, to enter all the same
        expect(BookkeepingTestingUtilities.getText(root.querySelectorAll('li')[1])).toContain('Line unknown Abgezogener Gewerbeverlust 3000');
        expect(text).toContain('Compare at the end');
        expect(text).toContain('595,00');
    });

    test('copies the value of a field and says so, and says when the browser refused', async () => {
        const [fixture, root] = await render();
        const button: HTMLButtonElement | null = root.querySelector('li button');

        expect(button?.getAttribute('aria-label')).toBe('Copy Line 39 · Code 10 Gewinn aus Gewerbebetrieb');
        button?.click();
        await BookkeepingTestingUtilities.render(fixture);
        expect(copied).toEqual(['20000']);
        expect(getStatus(root)).toBe('Line 39 · Code 10 Gewinn aus Gewerbebetrieb copied');

        Reflect.deleteProperty(navigator, 'clipboard');
        button?.click();
        await BookkeepingTestingUtilities.render(fixture);
        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe('The browser didn\'t copy the value. Select and copy it yourself.');
        expect(getStatus(root)).toBe('');
    });
});