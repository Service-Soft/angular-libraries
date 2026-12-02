import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { inject, InjectionToken, Provider, signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { IDBFactory } from 'fake-indexeddb';
import { firstValueFrom } from 'rxjs';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { CachedRequest } from './cached-request.model';
import { provideOfflineConfig } from './offline-config.provider';
import { OfflineFilesService } from './offline-files.service';
import { OFFLINE_REQUEST_METADATA } from './offline-request-metadata.provider';
import { offlineInterceptor } from './offline.interceptor';
import { OfflineService } from './offline.service';

/**
 * A todo, as the server has it.
 */
type Todo = {
    id: number | string,
    title: string,
    done?: boolean
};

const TODO_CONTEXT: HttpContext = new HttpContext().set(OFFLINE_REQUEST_METADATA, { type: 'todo' });
const ITEM_CONTEXT: HttpContext = new HttpContext().set(OFFLINE_REQUEST_METADATA, { type: 'item' });

function setConnection(online: boolean): void {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
}

// who is logged in and the tenant they act in, like the AuthService of ngx-auth tells them.
const USER: InjectionToken<WritableSignal<string | undefined>> = new InjectionToken('USER', { providedIn: 'root', factory: () => signal('ada') });
const TENANT: InjectionToken<WritableSignal<string | undefined>> = new InjectionToken('TENANT', { providedIn: 'root', factory: () => signal('tenant-a') });

const BY_USER_AND_TENANT: Provider = provideOfflineConfig({
    headers: { 'x-tenant-id': () => inject(TENANT)() },
    scope: () => inject(USER)()
});

function setup(online: boolean = false, providers: Provider[] = []): [OfflineService, HttpClient, HttpTestingController] {
    setConnection(online);
    // jsdom has no IndexedDB, where the files of requests are kept: this one runs in memory, empty for every test.
    vi.stubGlobal('indexedDB', new IDBFactory());
    TestBed.configureTestingModule({
        providers: [provideHttpClient(withInterceptors([offlineInterceptor])), provideHttpClientTesting(), ...providers]
    });
    return [TestBed.inject(OfflineService), TestBed.inject(HttpClient), TestBed.inject(HttpTestingController)];
}

// the app makes its requests while offline, through the interceptor like in a real app.
async function createTodoOffline(http: HttpClient, title: string): Promise<Todo> {
    return await firstValueFrom(http.post<Todo>('/api/todos', { title }, { context: TODO_CONTEXT }));
}

// the next request of a sync is sent once the one before was answered.
async function expectRequest(backend: HttpTestingController, method: string, url: string): Promise<TestRequest> {
    return await vi.waitFor(() => backend.expectOne({ method, url }));
}

describe('OfflineService', () => {
    afterEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        TestBed.inject(HttpTestingController).verify();
    });

    test('follows the connection of the browser', () => {
        const [offlineService] = setup(true);
        expect(offlineService.offline()).toBe(false);

        setConnection(false);
        expect(offlineService.offline()).toBe(true);
        setConnection(true);
        expect(offlineService.offline()).toBe(false);
    });

    test('keeps the requests in the browser, so they are still there after a reload, and sees the ones of other tabs', async () => {
        const [, http] = setup();
        await createTodoOffline(http, 'Buy milk');

        TestBed.resetTestingModule();
        const [afterReload] = setup();
        expect(afterReload.cachedRequests().map(request => request.body)).toEqual([{ title: 'Buy milk' }]);

        // another tab of the app kept a second one
        const otherTab: CachedRequest = { ...afterReload.cachedRequests()[0], id: 'offline-other', body: { title: 'Call mom' } };
        localStorage.setItem('offlineRequests', JSON.stringify([...afterReload.cachedRequests(), otherTab]));
        window.dispatchEvent(new StorageEvent('storage', { key: 'offlineRequests' }));
        expect(afterReload.cachedRequests().map(request => request.body)).toEqual([{ title: 'Buy milk' }, { title: 'Call mom' }]);
    });

    test('applies the changes made offline to the entities of their type, matching the id exactly', async () => {
        const [offlineService, http] = setup();
        const loaded: Todo[] = [{ id: 1, title: 'Water plants' }, { id: 11, title: 'Pay rent' }, { id: 12, title: 'Clean up' }];
        const created: Todo = await createTodoOffline(http, 'Buy milk');
        await firstValueFrom(http.patch(`/api/todos/${created.id}`, { done: true }, { context: TODO_CONTEXT }));
        await firstValueFrom(http.patch('/api/todos/11', { done: true }, { context: TODO_CONTEXT }));
        await firstValueFrom(http.delete('/api/todos/12', { context: TODO_CONTEXT }));
        // an entity that isn't loaded, like one of another page, changes nothing
        await firstValueFrom(http.delete('/api/todos/99', { context: TODO_CONTEXT }));
        await firstValueFrom(http.post('/api/items', { name: 'Milk' }, { context: ITEM_CONTEXT }));

        expect(offlineService.applyOfflineData('todo', loaded)).toEqual([
            { id: 1, title: 'Water plants' },
            { id: 11, title: 'Pay rent', done: true },
            { id: created.id, title: 'Buy milk', done: true }
        ]);
        expect(loaded).toEqual([{ id: 1, title: 'Water plants' }, { id: 11, title: 'Pay rent' }, { id: 12, title: 'Clean up' }]);
    });

    test('syncs a change in the tenant it was made in after the user switched, and shows it only there', async () => {
        const [offlineService, http, backend] = setup(false, [BY_USER_AND_TENANT]);
        const loaded: Todo[] = [{ id: 1, title: 'Call Bob' }];
        await createTodoOffline(http, 'Buy milk');
        // a request that names a tenant itself keeps its own
        await firstValueFrom(http.post<Todo>('/api/todos', { title: 'Shared' }, { context: TODO_CONTEXT, headers: { 'x-tenant-id': 'tenant-c' } }));
        expect(offlineService.applyOfflineData('todo', loaded).map(todo => todo.title)).toEqual(['Call Bob', 'Buy milk']);

        TestBed.inject(TENANT).set('tenant-b');
        expect(offlineService.applyOfflineData('todo', loaded).map(todo => todo.title)).toEqual(['Call Bob']);
        // the sync dialog still lists them, so the user can sync them from anywhere
        expect(offlineService.cachedRequests().map(request => request.headers)).toEqual([{ 'x-tenant-id': 'tenant-a' }, { 'x-tenant-id': 'tenant-c' }]);

        setConnection(true);
        const synced: Promise<void> = offlineService.syncAll();
        const first: TestRequest = await expectRequest(backend, 'POST', '/api/todos');
        expect(first.request.headers.get('x-tenant-id')).toBe('tenant-a');
        first.flush({ id: 2, title: 'Buy milk' });
        const second: TestRequest = await expectRequest(backend, 'POST', '/api/todos');
        expect(second.request.headers.get('x-tenant-id')).toBe('tenant-c');
        second.flush({ id: 3, title: 'Shared' });
        await synced;
        expect(offlineService.cachedRequests()).toEqual([]);
    });

    test('never sends a change with the login of somebody else, and shows it only to who made it', async () => {
        const [offlineService, http, backend] = setup(false, [BY_USER_AND_TENANT]);
        await createTodoOffline(http, 'Buy milk');
        const [byAda] = offlineService.cachedRequests();
        expect(byAda.scope).toBe('ada');

        // another user logs in on the same device
        TestBed.inject(USER).set('grace');
        expect(offlineService.cachedRequests()).toEqual([]);
        expect(offlineService.applyOfflineData('todo', [])).toEqual([]);
        setConnection(true);
        await offlineService.syncAll();
        await expect(offlineService.sync(byAda)).rejects.toThrow('made by somebody else');
        offlineService.removeAll();
        backend.expectNone('/api/todos');

        TestBed.inject(USER).set('ada');
        expect(offlineService.cachedRequests()).toEqual([byAda]);
        const synced: Promise<void> = offlineService.syncAll();
        (await expectRequest(backend, 'POST', '/api/todos')).flush({ id: 2, title: 'Buy milk' });
        await synced;
    });

    test('syncs every request once, oldest first, and gives the later ones the id the server created', async () => {
        const [offlineService, http, backend] = setup();
        const created: Todo = await createTodoOffline(http, 'Buy milk');
        await firstValueFrom(http.patch(`/api/todos/${created.id}`, { done: true }, { context: TODO_CONTEXT }));
        await firstValueFrom(http.post('/api/items', { todoId: created.id, name: 'Milk' }, { context: ITEM_CONTEXT }));
        await firstValueFrom(http.delete('/api/todos/3', { context: TODO_CONTEXT }));
        setConnection(true);

        const synced: Promise<void> = offlineService.syncAll();
        const post: TestRequest = await expectRequest(backend, 'POST', '/api/todos');
        expect(post.request.body).toEqual({ title: 'Buy milk' });
        post.flush({ id: 7, title: 'Buy milk' });
        (await expectRequest(backend, 'PATCH', '/api/todos/7')).flush({ id: 7, title: 'Buy milk', done: true });
        const item: TestRequest = await expectRequest(backend, 'POST', '/api/items');
        // the id keeps the type the server gave it
        expect(item.request.body).toEqual({ todoId: 7, name: 'Milk' });
        item.flush({ id: 1, todoId: 7, name: 'Milk' });
        (await expectRequest(backend, 'DELETE', '/api/todos/3')).flush({});
        await synced;

        expect(offlineService.cachedRequests()).toEqual([]);
        expect(localStorage.getItem('offlineRequests')).toBe('[]');
    });

    test('stops at the first request that fails, keeps it and every later one, and never sends one twice', async () => {
        const [offlineService, http, backend] = setup();
        await createTodoOffline(http, 'Buy milk');
        await createTodoOffline(http, 'Pay rent');
        await createTodoOffline(http, 'Call mom');
        setConnection(true);

        const synced: Promise<void> = offlineService.syncAll();
        (await expectRequest(backend, 'POST', '/api/todos')).flush({ id: 1, title: 'Buy milk' });
        (await expectRequest(backend, 'POST', '/api/todos')).flush('Unavailable', { status: 503, statusText: 'Service Unavailable' });
        await expect(synced).rejects.toThrow();
        expect(offlineService.cachedRequests().map(request => request.body)).toEqual([{ title: 'Pay rent' }, { title: 'Call mom' }]);

        // the retry starts with the one that failed
        const retried: Promise<void> = offlineService.syncAll();
        const payRent: TestRequest = await expectRequest(backend, 'POST', '/api/todos');
        expect(payRent.request.body).toEqual({ title: 'Pay rent' });
        payRent.flush({ id: 2, title: 'Pay rent' });
        (await expectRequest(backend, 'POST', '/api/todos')).flush({ id: 3, title: 'Call mom' });
        await retried;
        expect(offlineService.cachedRequests()).toEqual([]);
    });

    test('syncs a single request only once the entity it uses was synced', async () => {
        const [offlineService, http, backend] = setup();
        const created: Todo = await createTodoOffline(http, 'Buy milk');
        await firstValueFrom(http.patch(`/api/todos/${created.id}`, { done: true }, { context: TODO_CONTEXT }));
        setConnection(true);
        const [post, patch] = offlineService.cachedRequests();

        expect(offlineService.hasUnresolvedDependency(post)).toBe(false);
        expect(offlineService.hasUnresolvedDependency(patch)).toBe(true);
        await expect(offlineService.sync(patch)).rejects.toThrow('Sync the request that creates it first');
        backend.expectNone({ method: 'PATCH' });

        const synced: Promise<void> = offlineService.sync(post);
        (await expectRequest(backend, 'POST', '/api/todos')).flush({ id: 7, title: 'Buy milk' });
        await synced;
        const [patchWithId] = offlineService.cachedRequests();
        expect(patchWithId.url).toBe('/api/todos/7');
        expect(offlineService.hasUnresolvedDependency(patchWithId)).toBe(false);
    });

    test('takes over the changes the package before kept, with their offline ids, and syncs them', async () => {
        // what the package before stored: serialized HttpRequests, a POST with its offline id in the body, html to show
        localStorage.setItem('requests', JSON.stringify([
            {
                request: { method: 'POST', url: '/api/todos', urlWithParams: '/api/todos', body: { title: 'Buy milk', id: 'offline 1b2c' }, headers: {} },
                metadata: { idKey: 'id', type: 'todo', displayValue: '<b style="color: green;">POST</b> /api/todos' }
            },
            {
                request: { method: 'PATCH', url: '/api/todos/offline 1b2c', urlWithParams: '/api/todos/offline 1b2c', body: { done: true } },
                metadata: { idKey: 'id', type: 'todo', displayValue: 'Buy milk is <i>done</i>' }
            }
        ]));
        const [offlineService, , backend] = setup(true);

        expect(localStorage.getItem('requests')).toBeNull();
        expect(offlineService.cachedRequests().map(request => [request.method, request.url, request.body, request.displayValue])).toEqual([
            ['POST', '/api/todos', { title: 'Buy milk' }, 'POST /api/todos'],
            ['PATCH', '/api/todos/offline 1b2c', { done: true }, 'Buy milk is done']
        ]);
        expect(offlineService.hasUnresolvedDependency(offlineService.cachedRequests()[1])).toBe(true);

        const synced: Promise<void> = offlineService.syncAll();
        (await expectRequest(backend, 'POST', '/api/todos')).flush({ id: 7, title: 'Buy milk' });
        (await expectRequest(backend, 'PATCH', '/api/todos/7')).flush({});
        await synced;
    });

    test('leaves what someone else stored under the key of the package before', () => {
        localStorage.setItem('requests', JSON.stringify({ pending: 3 }));
        const [offlineService] = setup(true);

        expect(offlineService.cachedRequests()).toEqual([]);
        expect(localStorage.getItem('requests')).toBe('{"pending":3}');
    });

    test('discards requests without sending them', async () => {
        const [offlineService, http] = setup();
        await createTodoOffline(http, 'Buy milk');
        await createTodoOffline(http, 'Pay rent');

        offlineService.remove(offlineService.cachedRequests()[0]);
        expect(offlineService.cachedRequests().map(request => request.body)).toEqual([{ title: 'Pay rent' }]);
        offlineService.removeAll();
        expect(offlineService.cachedRequests()).toEqual([]);
        expect(localStorage.getItem('offlineRequests')).toBe('[]');
    });

    test('keeps a multipart body with its files, answers it with its json values, and sends the same body once synced', async () => {
        const [offlineService, http, backend] = setup();
        const files: OfflineFilesService = TestBed.inject(OfflineFilesService);
        const todo: Todo = await createTodoOffline(http, 'Buy milk');
        const body: FormData = new FormData();
        body.append('todoId', String(todo.id));
        body.append('receipt', new File(['%PDF'], 'receipt.pdf', { type: 'application/pdf' }));
        const json: object = { todoId: todo.id, receipt: { name: 'receipt.pdf', mimeType: 'application/pdf', size: 4 } };
        const context: HttpContext = new HttpContext().set(OFFLINE_REQUEST_METADATA, { type: 'item', body: json });

        const answered: object = await firstValueFrom(http.post<object>('/api/items', body, { context }));
        const [, kept] = offlineService.cachedRequests();
        expect(answered).toEqual({ ...json, id: kept?.id });
        // the file isn't in localStorage, which only holds its key
        expect(localStorage.getItem('offlineRequests')).not.toContain('%PDF');
        const key: string = kept?.formData?.[1]?.file?.key ?? '';
        expect(await (await files.resolve(key))?.text()).toBe('%PDF');
        setConnection(true);

        const synced: Promise<void> = offlineService.syncAll();
        (await expectRequest(backend, 'POST', '/api/todos')).flush({ id: 7, title: 'Buy milk' });
        const upload: TestRequest = await expectRequest(backend, 'POST', '/api/items');
        const sent: unknown = upload.request.body;
        const entries: [string, FormDataEntryValue][] = sent instanceof FormData ? [...sent.entries()] : [];
        // the field that used the todo created offline has the id the server gave it
        expect(entries[0]).toEqual(['todoId', '7']);
        const receipt: FormDataEntryValue | undefined = entries[1]?.[1];
        expect(receipt instanceof File ? [receipt.name, receipt.type, await receipt.text()] : undefined)
            .toEqual(['receipt.pdf', 'application/pdf', '%PDF']);
        upload.flush({ id: 1 });
        await synced;

        expect(await files.resolve(key)).toBeUndefined();
    });

    test('deletes the files of a multipart body that is discarded', async () => {
        const [offlineService, http] = setup();
        const body: FormData = new FormData();
        body.append('receipt', new File(['%PDF'], 'receipt.pdf', { type: 'application/pdf' }));
        await firstValueFrom(http.post('/api/items', body, { context: ITEM_CONTEXT }));
        const [kept] = offlineService.cachedRequests();
        // without json values, it is answered with the texts of its fields, which are none
        expect(kept?.body).toEqual({});
        const key: string = kept?.formData?.[0]?.file?.key ?? '';

        offlineService.removeAll();
        await vi.waitFor(async () => expect(await TestBed.inject(OfflineFilesService).resolve(key)).toBeUndefined());
    });
});