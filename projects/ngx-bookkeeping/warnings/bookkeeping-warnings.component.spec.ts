import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideBookkeepingConfig } from '@service-soft/ngx-bookkeeping/api';
import { afterEach, describe, expect, test } from 'vitest';
import { BookkeepingWarningModel } from 'zibri-contract';

import { BookkeepingTestingUtilities } from '../fixtures/bookkeeping-testing.utilities';
import { BOOKKEEPING_BASE_URL } from '../fixtures/bookkeeping.fixtures';
import { BookkeepingWarningsComponent } from './bookkeeping-warnings.component';

const WARNINGS_URL: string = `${BOOKKEEPING_BASE_URL}/warnings`;

const NEARING: BookkeepingWarningModel = {
    conformance: 'ustg-small-business',

    message: 'The revenue of 2026 so far, €21,000.00, nears €25,000.00, the limit of § 19 (1) UStG for the year before: should it exceed it this year, the company is no small business from 2027 on.'
};

describe('BookkeepingWarningsComponent', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
    });

    async function render(answer: BookkeepingWarningModel[] | 'error'): Promise<HTMLElement> {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting(), provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL })]
        });
        const fixture: ComponentFixture<BookkeepingWarningsComponent> = TestBed.createComponent(BookkeepingWarningsComponent);
        await BookkeepingTestingUtilities.render(fixture);
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: WARNINGS_URL });
        if (answer === 'error') {
            // eslint-disable-next-line unicorn/no-null -- an error the api answers has no body
            request.flush(null, { status: 500, statusText: 'Internal Server Error' });
        }
        else {
            request.flush(answer);
        }
        await BookkeepingTestingUtilities.render(fixture);
        return fixture.nativeElement as HTMLElement;
    }

    test('shows each warning of the api below its heading, the callout announcing its tone', async () => {
        const root: HTMLElement = await render([NEARING]);

        expect(BookkeepingTestingUtilities.getText(root)).toBe(`Warning Bookkeeping warnings ${NEARING.message}`);
    });

    test('shows nothing while there are none', async () => {
        const root: HTMLElement = await render([]);

        expect(root.textContent.trim()).toBe('');
    });

    test('says when they couldn\'t be loaded', async () => {
        const root: HTMLElement = await render('error');

        expect(BookkeepingTestingUtilities.getText(root.querySelector('[role="alert"]'))).toBe('The warnings of the books couldn\'t be loaded.');
    });
});