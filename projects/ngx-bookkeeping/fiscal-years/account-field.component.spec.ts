import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, ErrorHandler, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { EntityProperty, EntityUtilities, Property } from '@service-soft/ngx-entity/entity';
import { describe, expect, test, vi } from 'vitest';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { ACCOUNT_IDS, BOOKKEEPING_BASE_URL } from '../fixtures/bookkeeping.fixtures';
import { AccountFieldComponent } from './account-field.component';

type FakeAnswerOf = ReturnType<typeof BookkeepingTestingUtilities.getBookAnswers>[string];

const ACCOUNTS_PATH: string = `GET ${BOOKKEEPING_BASE_URL}/accounts`;

class Row {
    @Property.custom<Row, string>({
        displayName: 'Account',
        component: async () => await Promise.resolve(AccountFieldComponent),
        data: { statementPositions: ['income-statement.8', 'assets.B.IV'] }
    })
    rentId!: string;

    @Property.custom<Row, string>({ displayName: 'Account', component: async () => await Promise.resolve(AccountFieldComponent) })
    anyId!: string;
}

@Component({
    template: '<ngx-bookkeeping-account-field [property]="property()" [entity]="{}" [(value)]="value" />',
    imports: [AccountFieldComponent]
})
class HostComponent {
    readonly property: WritableSignal<EntityProperty<Row>> = signal(getProperty('rentId'));

    readonly value: WritableSignal<string | undefined> = signal<string | undefined>(undefined);
}

function getProperty(key: keyof Row): EntityProperty<Row> {
    const found: EntityProperty<Row> | undefined = EntityUtilities.resolveProperties(Row).find(p => p.key === key);
    if (found == undefined) {
        throw new Error(`There is no property "${key}".`);
    }
    return found;
}

// shows the field of a property with the account chosen already, and answers the accounts of the books.
async function render(key: keyof Row, chosenId?: string, status: number = 200): Promise<ComponentFixture<HostComponent>> {
    TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.property.set(getProperty(key));
    fixture.componentInstance.value.set(chosenId);
    const answer: FakeAnswerOf = BookkeepingTestingUtilities.getBookAnswers()[ACCOUNTS_PATH];
    await BookkeepingTestingUtilities.settle(fixture, { [ACCOUNTS_PATH]: { ...answer, status } });
    await BookkeepingTestingUtilities.render(fixture);
    return fixture;
}

function getInput(fixture: ComponentFixture<HostComponent>): HTMLInputElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector('input');
}

describe('AccountFieldComponent', () => {
    test('offers the open accounts of the positions its data names', async () => {
        const fixture: ComponentFixture<HostComponent> = await render('rentId');
        await expect(BookkeepingTestingUtilities.choose(fixture, getInput(fixture), '1400 Receivables')).rejects.toThrow('There is no option');
        await expect(BookkeepingTestingUtilities.choose(fixture, getInput(fixture), '4211 Rent of the old office')).rejects.toThrow('There is no option');
        await BookkeepingTestingUtilities.choose(fixture, getInput(fixture), '4210 Rent');
        expect(fixture.componentInstance.value()).toBe(ACCOUNT_IDS.rent);
        await BookkeepingTestingUtilities.choose(fixture, getInput(fixture), '1200 Bank');
        expect(fixture.componentInstance.value()).toBe(ACCOUNT_IDS.bank);
    });

    test('offers every open account without a position', async () => {
        const fixture: ComponentFixture<HostComponent> = await render('anyId');
        await BookkeepingTestingUtilities.choose(fixture, getInput(fixture), '1200 Bank');
        expect(fixture.componentInstance.value()).toBe(ACCOUNT_IDS.bank);
    });

    test('shows the account chosen already, closed or of another position', async () => {
        expect(getInput(await render('rentId', ACCOUNT_IDS.oldRent))?.value).toBe('4211 Rent of the old office');
        TestBed.resetTestingModule();
        expect(getInput(await render('rentId', ACCOUNT_IDS.receivables))?.value).toBe('1400 Receivables');
    });

    test('gives accounts that can\'t be loaded to the ErrorHandler', async () => {
        const handleError: ReturnType<typeof vi.fn> = vi.fn();
        TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError } }] });
        await render('anyId', undefined, 500);
        expect(handleError).toHaveBeenCalledOnce();
    });
});
