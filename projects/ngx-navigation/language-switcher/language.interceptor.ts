import { HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject, LOCALE_ID } from '@angular/core';
import { Observable } from 'rxjs';

/**
 * Asks every request for the language of the app, the LOCALE_ID the language switcher marks as the current one: sends it
 * as the `Accept-Language` of each request that names none itself, in place of the languages of the browser. An api,
 * like one of zibri, then answers in the language the user chose, such as the texts it writes and keeps. Register it
 * with `provideHttpClient(withInterceptors([languageInterceptor]))`.
 * @param request - The request.
 * @param next - The next handler.
 * @returns The events of the request.
 */
export const languageInterceptor: HttpInterceptorFn = (
    request: HttpRequest<unknown>,
    next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => next(request.headers.has('Accept-Language')
    ? request
    : request.clone({ setHeaders: { 'Accept-Language': inject(LOCALE_ID) } }));