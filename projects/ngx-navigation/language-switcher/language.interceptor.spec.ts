import { HttpClient, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, test } from 'vitest';

import { languageInterceptor } from './language.interceptor';

describe('languageInterceptor', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withInterceptors([languageInterceptor])),
                provideHttpClientTesting(),
                { provide: LOCALE_ID, useValue: 'de' }
            ]
        });
    });

    test('asks a request for the language of the app', async () => {
        const answer: Promise<unknown> = firstValueFrom(TestBed.inject(HttpClient).get('https://api.example.com/bank/transactions'));

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne('https://api.example.com/bank/transactions');
        request.flush({});
        await answer;

        expect(request.request.headers.get('Accept-Language')).toBe('de');
    });

    test('keeps the language a request names itself', async () => {
        const headers: HttpHeaders = new HttpHeaders({ 'Accept-Language': 'fr' });
        const answer: Promise<unknown> = firstValueFrom(TestBed.inject(HttpClient).get('https://api.example.com/pages', { headers }));

        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne('https://api.example.com/pages');
        request.flush({});
        await answer;

        expect(request.request.headers.get('Accept-Language')).toBe('fr');
    });
});