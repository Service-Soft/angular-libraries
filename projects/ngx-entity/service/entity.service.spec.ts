import { HttpParams, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EntityClass, EntityFile, Property } from '@service-soft/ngx-entity/entity';
import { HttpTestingUtilities } from 'testing/http';
import { afterEach, describe, expect, test } from 'vitest';
import { FileReference, PaginationResult, PERSONAL_DATA_PLACEHOLDERS_HEADER, PERSONAL_DATA_PLACEHOLDERS_KEY, PersonalDataPlaceholders } from 'zibri-contract';

import { EntityPageQuery } from './entity-page-query.model';
import { EntityService } from './entity.service';

class Task {
    @Property.string({ displayName: 'Id', format: 'uuid' })
    id!: string;

    @Property.string({ displayName: 'Title' })
    title!: string;

    @Property.number({ displayName: 'Priority' })
    priority!: number;

    @Property.date({ displayName: 'Due at', required: false })
    dueAt?: Date;
}

// the service checks them against FilterConfig<Task> and OrderConfig<Task>.
type TaskFilter = { title: 'iLike', priority: 'range' };
type TaskOrder = { dueAt: true, priority: true };

@Injectable({ providedIn: 'root' })
class TaskService extends EntityService<Task, TaskFilter, TaskOrder> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/tasks';
    override readonly filter: TaskFilter = { title: 'iLike', priority: 'range' };
    override readonly order: TaskOrder = { dueAt: true, priority: true };
}

// an entity whose id has another name, which needs an override of getId.
class Country {
    @Property.string({ displayName: 'Code' })
    code!: string;
}

@Injectable({ providedIn: 'root' })
class CountryService extends EntityService<Country> {
    readonly entity: EntityClass<Country> = Country;
    readonly baseUrl: string = '/api/countries';
}

// an entity with a file, which is written in multipart bodies.
class Expense {
    @Property.string({ displayName: 'Id', format: 'uuid' })
    id!: string;

    @Property.string({ displayName: 'Title' })
    title!: string;

    @Property.number({ displayName: 'Amount' })
    amount!: number;

    @Property.date({ displayName: 'Paid at' })
    paidAt!: Date;

    @Property.array({ displayName: 'Tags', items: { type: 'string' } })
    tags!: string[];

    @Property.file({ displayName: 'Receipt', allowedFileTypes: ['application/pdf'], required: false })
    receipt?: EntityFile | null;
}

@Injectable({ providedIn: 'root' })
class ExpenseService extends EntityService<Expense> {
    readonly entity: EntityClass<Expense> = Expense;
    readonly baseUrl: string = '/api/expenses';
}

const RECEIPT: FileReference = { name: 'receipt.pdf', mimeType: 'application/pdf', size: 4, url: '/api/expenses/e1/files/receipt' };
const EXPENSE_JSON: object = { id: 'e1', title: 'Train', amount: 12.5, paidAt: '2026-03-01T09:00:00.000Z', tags: ['travel'] };
const EXPENSE: Expense = { id: 'e1', title: 'Train', amount: 12.5, paidAt: new Date('2026-03-01T09:00:00.000Z'), tags: ['travel'] };

class Tag {
    @Property.string({ displayName: 'Id', format: 'uuid' })
    id!: string;

    @Property.string({ displayName: 'Name' })
    name!: string;
}

@Injectable({ providedIn: 'root' })
class TagService extends EntityService<Tag> {
    readonly entity: EntityClass<Tag> = Tag;
    readonly baseUrl: string = '/api/tags';
}

// an entity with a relation to many others through a join table, which is sent as their ids.
class Article {
    @Property.string({ displayName: 'Id', format: 'uuid' })
    id!: string;

    @Property.manyToMany({ displayName: 'Tags', target: () => Tag, inverseSide: 'name', service: () => TagService, label: 'name' })
    tags!: Tag[];
}

@Injectable({ providedIn: 'root' })
class ArticleService extends EntityService<Article> {
    readonly entity: EntityClass<Article> = Article;
    readonly baseUrl: string = '/api/articles';
}

// a customer whose name the user was answered a pseudonym of, as they may not read it, unless it is a company
class Customer {
    @Property.string({ displayName: 'Id', format: 'uuid' })
    id!: string;

    @Property.string({ displayName: 'Name', locked: (customer: Partial<Customer>) => customer.company !== true })
    name!: string;

    @Property.boolean({ displayName: 'Company' })
    company!: boolean;

    @Property.string({ displayName: 'Note' })
    note!: string;
}

@Injectable({ providedIn: 'root' })
class CustomerService extends EntityService<Customer> {
    readonly entity: EntityClass<Customer> = Customer;
    readonly baseUrl: string = '/api/customers';
}

// a route that answers every task at once, like one of a few entities every view needs all of.
@Injectable({ providedIn: 'root' })
class AllTasksService extends EntityService<Task, TaskFilter, TaskOrder> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/all-tasks';
    override readonly filter: TaskFilter = { title: 'iLike', priority: 'range' };
    override readonly order: TaskOrder = { dueAt: true, priority: true };
    override readonly paged: boolean = false;
}

// a paged route that takes params of its own instead of the json filter and order.
@Injectable({ providedIn: 'root' })
class SearchedTaskService extends EntityService<Task, TaskFilter, TaskOrder> {
    readonly entity: EntityClass<Task> = Task;
    readonly baseUrl: string = '/api/searched-tasks';
    override readonly filter: TaskFilter = { title: 'iLike', priority: 'range' };

    protected override resolveListParams(query: EntityPageQuery<Task, TaskFilter, TaskOrder>): HttpParams {
        return new HttpParams({ fromObject: { page: query.page, limit: query.limit, search: query.filter?.title ?? '' } });
    }
}

// what the server answers: json, so the dates are strings.
const TASK_JSON: object = { id: 'a1', title: 'Write the docs', priority: 2, dueAt: '2026-03-01T09:00:00.000Z' };
const TASK: Task = { id: 'a1', title: 'Write the docs', priority: 2, dueAt: new Date('2026-03-01T09:00:00.000Z') };

// the fields of a multipart body, none for a body of json.
function findEntries(request: TestRequest): [string, FormDataEntryValue][] {
    const body: unknown = request.request.body;
    return body instanceof FormData ? [...body.entries()] : [];
}

function setup(): [TaskService, HttpTestingController] {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return [TestBed.inject(TaskService), TestBed.inject(HttpTestingController)];
}

describe('EntityService', () => {
    afterEach(() => {
        TestBed.inject(HttpTestingController).verify();
    });

    test('resolves a page with its filter and order as json, and turns the dates of the answer into dates', async () => {
        const [service, http] = setup();

        const page: Promise<PaginationResult<Task>> = service.resolvePage({
            page: 2,
            limit: 10,
            filter: { title: 'docs', priority: { from: 2 } },
            order: { dueAt: 'ASC', priority: 'DESC' }
        });
        const request: TestRequest = http.expectOne(candidate => candidate.url === '/api/tasks');
        expect(request.request.method).toBe('GET');
        expect(request.request.params.get('page')).toBe('2');
        expect(request.request.params.get('limit')).toBe('10');
        expect(request.request.params.get('filter')).toBe('{"title":"docs","priority":{"from":2}}');
        expect(request.request.params.get('order')).toBe('{"dueAt":"ASC","priority":"DESC"}');
        request.flush({ items: [TASK_JSON], totalAmount: 11 });

        expect(await page).toEqual({ items: [TASK], totalAmount: 11 });
    });

    test('leaves out a filter and an order that are empty', async () => {
        const [service, http] = setup();

        const page: Promise<PaginationResult<Task>> = service.resolvePage({ page: 1, limit: 10, filter: {}, order: {} });
        const request: TestRequest = http.expectOne(candidate => candidate.url === '/api/tasks');
        expect(request.request.params.keys()).toEqual(['page', 'limit']);
        request.flush({ items: [], totalAmount: 0 });

        expect(await page).toEqual({ items: [], totalAmount: 0 });
    });

    test('filters, orders and pages a route that answers every entity in the browser, like zibri would', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const service: AllTasksService = TestBed.inject(AllTasksService);

        const page: Promise<PaginationResult<Task>> = service.resolvePage({
            page: 2,
            limit: 1,
            filter: { title: 'DOCS', priority: { from: 2 } },
            order: { priority: 'DESC' }
        });
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne('/api/all-tasks');
        expect(request.request.params.keys()).toEqual([]);
        request.flush([
            TASK_JSON,
            { id: 'a2', title: 'Read the docs', priority: 3 },
            { id: 'a3', title: 'Read the docs again', priority: 1 },
            { id: 'a4', title: 'Release', priority: 5 }
        ]);

        // a1 and a2 meet both filters, a2 first by its priority, so the second page is a1
        expect(await page).toEqual({ items: [TASK], totalAmount: 2 });
    });

    test('sends the params of resolveListParams to a route that takes its own', async () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const service: SearchedTaskService = TestBed.inject(SearchedTaskService);

        const page: Promise<PaginationResult<Task>> = service.resolvePage({ page: 1, limit: 10, filter: { title: 'docs' } });
        const request: TestRequest = TestBed.inject(HttpTestingController).expectOne(candidate => candidate.url === '/api/searched-tasks');
        expect(request.request.params.toString()).toBe('page=1&limit=10&search=docs');
        request.flush({ items: [TASK_JSON], totalAmount: 1 });

        expect(await page).toEqual({ items: [TASK], totalAmount: 1 });
    });

    test('resolves one entity by its id', async () => {
        const [service, http] = setup();

        const task: Promise<Task> = service.resolveById('a1');
        http.expectOne({ method: 'GET', url: '/api/tasks/a1' }).flush(TASK_JSON);

        expect(await task).toEqual(TASK);
    });

    test('creates an entity with its values', async () => {
        const [service, http] = setup();

        const task: Promise<Task> = service.create({ title: 'Write the docs', priority: 2 });
        const request: TestRequest = http.expectOne({ method: 'POST', url: '/api/tasks' });
        expect(request.request.body).toEqual({ title: 'Write the docs', priority: 2 });
        request.flush(TASK_JSON);

        expect(await task).toEqual(TASK);
    });

    test('changes an entity by sending only what changed', async () => {
        const [service, http] = setup();

        const task: Promise<Task> = service.update(TASK, { ...TASK, title: 'Write the README', dueAt: new Date('2026-03-01T09:00:00.000Z') });
        const request: TestRequest = http.expectOne({ method: 'PATCH', url: '/api/tasks/a1' });
        expect(request.request.body).toEqual({ title: 'Write the README' });
        request.flush({ ...TASK_JSON, title: 'Write the README' });

        expect(await task).toEqual({ ...TASK, title: 'Write the README' });
    });

    test('asks for the placeholders of personal data, keeps them with the entity and never sends them back', async () => {
        const [service, http] = setup();
        const placeholders: PersonalDataPlaceholders = { title: [{ start: 5, length: 10, kind: 'redacted' }] };

        const task: Promise<Task> = service.resolveById('a1');
        const reading: TestRequest = http.expectOne({ method: 'GET', url: '/api/tasks/a1' });
        expect(reading.request.headers.get(PERSONAL_DATA_PLACEHOLDERS_HEADER)).toBe('true');
        reading.flush({ ...TASK_JSON, title: 'Call [redacted]', [PERSONAL_DATA_PLACEHOLDERS_KEY]: placeholders });
        const read: Task = await task;
        expect(Reflect.get(read, PERSONAL_DATA_PLACEHOLDERS_KEY)).toEqual(placeholders);

        const changed: Promise<Task> = service.update(read, { ...read, title: 'Call [redacted] today' });
        const changing: TestRequest = http.expectOne({ method: 'PATCH', url: '/api/tasks/a1' });
        expect(changing.request.headers.get(PERSONAL_DATA_PLACEHOLDERS_HEADER)).toBe('true');
        expect(changing.request.body).toEqual({ title: 'Call [redacted] today' });
        changing.flush({ ...TASK_JSON, title: 'Call [redacted] today' });
        expect((await changed).title).toBe('Call [redacted] today');
    });

    test('never sends a locked value, which is not the one the entity has, and sends it while it is not locked', async () => {
        setup();
        const http: HttpTestingController = TestBed.inject(HttpTestingController);
        const service: CustomerService = TestBed.inject(CustomerService);
        const person: Customer = { id: 'c1', name: 'pseudonym-4f2a', company: false, note: 'Calls back' };

        const changed: Promise<Customer> = service.update(person, { ...person, name: 'Ada', note: 'Called' });
        const request: TestRequest = http.expectOne({ method: 'PATCH', url: '/api/customers/c1' });
        expect(request.request.body).toEqual({ note: 'Called' });
        request.flush({ ...person, note: 'Called' });
        await changed;

        const company: Customer = { id: 'c2', name: 'Acme GmbH', company: true, note: '' };
        const renamed: Promise<Customer> = service.update(company, { ...company, name: 'Acme AG' });
        const renaming: TestRequest = http.expectOne({ method: 'PATCH', url: '/api/customers/c2' });
        expect(renaming.request.body).toEqual({ name: 'Acme AG' });
        renaming.flush({ ...company, name: 'Acme AG' });
        await renamed;
    });

    test('deletes an entity', async () => {
        const [service, http] = setup();

        const deleted: Promise<void> = service.delete(TASK);
        HttpTestingUtilities.flushNoContent(http.expectOne({ method: 'DELETE', url: '/api/tasks/a1' }));

        await expect(deleted).resolves.toBeUndefined();
    });

    test('creates an entity with files in a multipart body, like zibri\'s CrudController reads it', async () => {
        setup();
        const http: HttpTestingController = TestBed.inject(HttpTestingController);
        const receipt: File = new File(['%PDF'], 'receipt.pdf', { type: 'application/pdf' });

        const expense: Promise<Expense> = TestBed.inject(ExpenseService).create({
            title: 'Train',
            amount: 12.5,
            paidAt: new Date('2026-03-01T09:00:00.000Z'),
            tags: ['travel'],
            receipt
        });
        const request: TestRequest = http.expectOne({ method: 'POST', url: '/api/expenses' });
        expect(findEntries(request)).toEqual([
            ['title', 'Train'],
            ['amount', '12.5'],
            ['paidAt', '2026-03-01T09:00:00.000Z'],
            ['tags', '["travel"]'],
            ['receipt', receipt]
        ]);
        request.flush({ ...EXPENSE_JSON, receipt: RECEIPT });

        expect((await expense).receipt).toEqual(RECEIPT);
    });

    test('changes an entity with files in a multipart body: an empty field removes the file, an unchanged one is kept', async () => {
        setup();
        const http: HttpTestingController = TestBed.inject(HttpTestingController);
        const service: ExpenseService = TestBed.inject(ExpenseService);
        const original: Expense = { ...EXPENSE, receipt: RECEIPT };

        const kept: Promise<Expense> = service.update(original, { ...original, title: 'Plane' });
        const keeping: TestRequest = http.expectOne({ method: 'PATCH', url: '/api/expenses/e1' });
        expect(findEntries(keeping)).toEqual([['title', 'Plane']]);
        keeping.flush({ ...EXPENSE_JSON, title: 'Plane', receipt: RECEIPT });
        expect((await kept).receipt).toEqual(RECEIPT);

        // eslint-disable-next-line unicorn/no-null -- a removed file is null, which zibri gets as an empty field
        const removed: Promise<Expense> = service.update(original, { ...original, receipt: null });
        const removing: TestRequest = http.expectOne({ method: 'PATCH', url: '/api/expenses/e1' });
        expect(findEntries(removing)).toEqual([['receipt', '']]);
        removing.flush(EXPENSE_JSON);
        expect((await removed).receipt).toBeUndefined();
    });

    test('sends a relation through a join table as the ids of the related entities, which replace the ones it had', async () => {
        setup();
        const http: HttpTestingController = TestBed.inject(HttpTestingController);
        const angular: Tag = { id: 't1', name: 'Angular' };
        const typescript: Tag = { id: 't2', name: 'TypeScript' };
        const original: Article = { id: 'r1', tags: [angular] };

        const article: Promise<Article> = TestBed.inject(ArticleService).update(original, { ...original, tags: [angular, typescript] });
        const request: TestRequest = http.expectOne({ method: 'PATCH', url: '/api/articles/r1' });
        expect(request.request.body).toEqual({ tags: [{ id: 't1' }, { id: 't2' }] });
        request.flush({ id: 'r1', tags: [angular, typescript] });

        expect((await article).tags).toEqual([angular, typescript]);
    });

    test('refuses an entity without a string id, which has no route', () => {
        setup();

        expect(() => TestBed.inject(CountryService).getId({ code: 'DE' })).toThrow('An entity of /api/countries has no string id.');
    });
});