import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { EntityClass, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { firstValueFrom } from 'rxjs';
import { FilterConfig, OrderConfig, PaginationResult, PERSONAL_DATA_PLACEHOLDERS_HEADER } from 'zibri-contract';

import { EntityFormDataUtilities } from './entity-form-data.utilities';
import { EntityListUtilities } from './entity-list.utilities';
import { EntityOfflineWrites } from './entity-offline-writes.model';
import { ENTITY_OFFLINE_WRITES } from './entity-offline-writes.provider';
import { EntityPageQuery } from './entity-page-query.model';

/**
 * Reads and writes the entities of one class at the routes of a CrudController of zibri. Extend it once per entity,
 * with the same filter and order config the controller takes:
 * ```ts
 * const taskFilter = { title: 'iLike', status: 'oneOf' } as const satisfies FilterConfig<Task>;
 *
 * @Injectable({ providedIn: 'root' })
 * export class TaskService extends EntityService<Task, typeof taskFilter> {
 *     readonly entity = Task;
 *     readonly baseUrl = '/api/tasks';
 *     override readonly filter = taskFilter;
 * }
 * ```
 * Override a method for routes of your own. It needs HttpClient, from provideHttpClient.
 *
 * Entities listed below another one, like the recurring tasks of a project at `/api/projects/:id/recurring-tasks`, take
 * that one as their scope `S`: the table passes its `scope` on, and resolveCollectionUrl resolves the url of the list.
 */
export abstract class EntityService<
    T extends object,
    F extends FilterConfig<T> = FilterConfig<T>,
    O extends OrderConfig<T> = OrderConfig<T>,
    S = unknown
> {
    /**
     * Sends the requests of the default methods.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    /**
     * The headers of the default requests. They ask zibri to tell where a text of an answer holds placeholders of
     * personal data, under `personalDataPlaceholders` of each object, which the string and textarea fields show as
     * badges. Send them with the requests of a method you override as well.
     */
    protected readonly headers: HttpHeaders = new HttpHeaders({ [PERSONAL_DATA_PLACEHOLDERS_HEADER]: 'true' });

    // only with provideOfflineEntities, which brings ngx-pwa: without it, the requests go like any other.
    private readonly offlineWrites: EntityOfflineWrites | undefined = inject(ENTITY_OFFLINE_WRITES);

    // what a locked condition runs in, like in the form that edited the entity.
    private readonly injector: Injector = inject(Injector);

    /**
     * The class of the entities, whose decorators describe them.
     */
    abstract readonly entity: EntityClass<T>;

    /**
     * The url of the controller, like '/api/tasks'.
     */
    abstract readonly baseUrl: string;

    /**
     * What the list may be filtered by, the filter of the controller. None by default.
     */
    readonly filter: F | undefined = undefined;

    /**
     * What the list may be ordered by, the order of the controller: undefined for zibri's default, every string,
     * number, boolean and date of the entity and the objects inside it, false for nothing.
     */
    readonly order: O | false | undefined = undefined;

    /**
     * Whether the list route answers a page, like the one of a CrudController, or every entity at once, as an array, like
     * a route of a few entities that every view needs all of. Such a list is filtered, ordered and paged in the browser,
     * by `equals`, `iLike`, `oneOf`, `includes` and `range` of the filter config. True by default.
     */
    readonly paged: boolean = true;

    /**
     * Whether a dialog that edits an entity loads it with resolveById before it opens, for a list that answers less of it
     * than resolveById, like without what its actions depend on. False by default, which shows the entity as the list
     * answered it. A page always loads its entity.
     */
    readonly loadBeforeEdit: boolean = false;

    /**
     * Resolves a page of the entities, with how many there are on all pages together.
     * By default it sends a GET request to the baseUrl with the params of resolveListParams. A route that isn't paged
     * answers every entity, which are then filtered, ordered and paged in the browser. With provideOfflineEntities, the
     * changes made offline are applied to the page and to how many there are.
     * @param query - The page, its size, and what the list is filtered and ordered by.
     * @param scope - What the entities are listed below, like their project, for resolveCollectionUrl.
     * @returns The entities of the page and how many there are.
     */
    async resolvePage(query: EntityPageQuery<T, F, O>, scope?: S): Promise<PaginationResult<T>> {
        const params: HttpParams = this.resolveListParams(query);
        const url: string = this.resolveCollectionUrl(scope);
        if (!this.paged) {
            const all: T[] = await firstValueFrom(this.http.get<T[]>(url, { params, headers: this.headers }));
            // the whole list is the first page, which the entities created offline are added to
            const result: PaginationResult<T> = this.applyOfflineWrites({ items: all, totalAmount: all.length }, 1);
            const items: T[] = result.items.map(item => EntityUtilities.resolveFromJson(this.entity, item));
            return EntityListUtilities.resolvePage(items, query, this.filter);
        }
        const answer: PaginationResult<T> = await firstValueFrom(
            this.http.get<PaginationResult<T>>(url, { params, headers: this.headers })
        );
        const result: PaginationResult<T> = this.applyOfflineWrites(answer, query.page);
        return { ...result, items: result.items.map(item => EntityUtilities.resolveFromJson(this.entity, item)) };
    }

    /**
     * Resolves the query params of the list route. By default `page`, `limit`, and `filter` and `order` as json, like a
     * CrudController takes them, and none for a route that isn't paged. Override it for a route that takes params of its
     * own, like `?accountId=…&search=…`:.
     * ```ts
     * protected override resolveListParams(query: EntityPageQuery<Task, typeof taskFilter>): HttpParams {
     *     return new HttpParams({ fromObject: { page: query.page, limit: query.limit, search: query.filter?.title ?? '' } });
     * }
     * ```
     * @param query - The page, its size, and what the list is filtered and ordered by.
     * @returns The params.
     */
    protected resolveListParams(query: EntityPageQuery<T, F, O>): HttpParams {
        if (!this.paged) {
            return new HttpParams();
        }
        let params: HttpParams = new HttpParams().set('page', query.page)
            .set('limit', query.limit);
        if (query.filter != undefined && Object.keys(query.filter).length > 0) {
            params = params.set('filter', JSON.stringify(query.filter));
        }
        if (query.order != undefined && Object.keys(query.order).length > 0) {
            params = params.set('order', JSON.stringify(query.order));
        }
        return params;
    }

    /**
     * Resolves the url the entities of a scope are listed at, created at and imported below, like
     * `${base}/projects/${scope.projectId}/recurring-tasks` for the recurring tasks of a project. Each entity is read,
     * changed and deleted at `${baseUrl}/${id}` either way. Override it for entities listed below another one.
     * @param scope - What the entities are listed below, undefined without a scope.
     * @returns The baseUrl by default.
     */
    // eslint-disable-next-line unusedImports/no-unused-vars
    protected resolveCollectionUrl(scope: S | undefined): string {
        return this.baseUrl;
    }

    /**
     * Resolves one entity.
     * By default it sends a GET request to `${baseUrl}/${id}`.
     * @param id - The id of the entity.
     * @returns The entity.
     */
    async resolveById(id: string): Promise<T> {
        const json: T = await firstValueFrom(this.http.get<T>(`${this.baseUrl}/${id}`, { headers: this.headers }));
        return EntityUtilities.resolveFromJson(this.entity, json);
    }

    /**
     * Creates an entity.
     * By default it sends a POST request to the url of resolveCollectionUrl with the values, without the relations, which zibri takes by
     * their joinColumns, as json, or as a multipart body for an entity with file properties, like zibri's CrudController
     * takes it. With provideOfflineEntities, it is kept while the user is offline, and answered with the entity and an
     * offline id.
     * @param values - The values of the new entity.
     * @param scope - What the entity is created below, like its project, for resolveCollectionUrl.
     * @returns The entity the server created.
     */
    async create(values: Partial<T>, scope?: S): Promise<T> {
        const body: Partial<T> = EntityUtilities.resolveWritableValues(this.entity, values);
        const json: T = await firstValueFrom(this.http.post<T>(
            this.resolveCollectionUrl(scope),
            this.resolveBody(body),
            { context: this.resolveWriteContext(values, body), headers: this.headers }
        ));
        return EntityUtilities.resolveFromJson(this.entity, json);
    }

    /**
     * Changes an entity, sending only the values that changed, without the relations, which zibri takes by their
     * joinColumns, and without a locked value, which isn't the one the entity has.
     * By default it sends a PATCH request to `${baseUrl}/${id}` with them, as json, or as a multipart body for an entity
     * with file properties: a chosen File replaces the file, null removes it, and an unchanged one is kept. With
     * provideOfflineEntities, it is kept while the user is offline, and answered with the changes.
     * @param original - The entity as it was loaded.
     * @param current - The whole entity with the user's changes, as a form holds it: a value it doesn't have is cleared.
     * @returns The entity as the server saved it.
     */
    async update(original: T, current: Partial<T>): Promise<T> {
        const changes: Partial<T> = this.resolveWithoutLocked(
            EntityUtilities.resolveChanges(this.entity, original, current),
            { ...original, ...current }
        );
        const json: T = await firstValueFrom(this.http.patch<T>(
            `${this.baseUrl}/${this.getId(original)}`,
            this.resolveBody(changes),
            { context: this.resolveWriteContext({ ...original, ...current }, changes), headers: this.headers }
        ));
        return EntityUtilities.resolveFromJson(this.entity, json);
    }

    /**
     * Imports entities from a json file, like one the table exported.
     * By default it sends a POST request to `/import` below the url of resolveCollectionUrl with the file in the multipart field `import`, and
     * expects the entities it created as the answer. Zibri's CrudController has no such route: add it to your
     * controller, or override this method.
     * @param file - The json file.
     * @param scope - What the entities are created below, like their project, for resolveCollectionUrl.
     * @returns The entities the server created.
     */
    async import(file: File, scope?: S): Promise<T[]> {
        const body: FormData = new FormData();
        body.append('import', file);
        const json: T[] = await firstValueFrom(
            this.http.post<T[]>(`${this.resolveCollectionUrl(scope)}/import`, body, { headers: this.headers })
        );
        return json.map(entity => EntityUtilities.resolveFromJson(this.entity, entity));
    }

    /**
     * Deletes an entity.
     * By default it sends a DELETE request to `${baseUrl}/${id}`. With provideOfflineEntities, it is kept while the user
     * is offline.
     * @param entity - The entity.
     */
    async delete(entity: T): Promise<void> {
        await firstValueFrom(this.http.delete(`${this.baseUrl}/${this.getId(entity)}`, { context: this.resolveWriteContext(entity) }));
    }

    /**
     * Gets what names an entity for the user, like the sync dialog of `@service-soft/ngx-pwa` shows a change made
     * offline with it. The url of the entity by default, or the baseUrl for one that has no id yet. Override it, like
     * `override getLabel(user: Partial<User>): string { return \`${user.firstName} ${user.lastName}\`; }`.
     * @param entity - The entity, or the values of one that may not be created yet.
     * @returns The label.
     */
    getLabel(entity: Partial<T>): string {
        const id: string | undefined = this.findId(entity);
        return id == undefined ? this.baseUrl : `${this.baseUrl}/${id}`;
    }

    /**
     * Finds the id of an entity, which its routes end with. Override it for an entity whose id is named differently.
     * @param entity - The entity, or the values of one that may not be created yet.
     * @returns Its `id` by default, or undefined when it has none, like a new entity.
     */
    findId(entity: Partial<T>): string | undefined {
        const id: unknown = Reflect.get(entity, 'id');
        return typeof id === 'string' ? id : undefined;
    }

    /**
     * Gets the id of an entity, which its routes end with, by findId.
     * @param entity - The entity.
     * @returns Its id.
     * @throws {Error} When it has none. Override findId for an entity whose id is named differently.
     */
    getId(entity: T): string {
        const id: string | undefined = this.findId(entity);
        if (id == undefined) {
            throw new TypeError(`An entity of ${this.baseUrl} has no string id. Override findId for an id of another name.`);
        }
        return id;
    }

    // the changes made offline are json like the answer, so they are applied before it becomes entities.
    private applyOfflineWrites(answer: PaginationResult<T>, page: number): PaginationResult<T> {
        return this.offlineWrites?.applyToPage(this.baseUrl, answer, page, entity => this.findId(entity)) ?? answer;
    }

    // a locked value is what the user was shown in place of the one the entity has, which it would replace.
    private resolveWithoutLocked(changes: Partial<T>, values: Partial<T>): Partial<T> {
        const res: Partial<T> = { ...changes };
        for (const { key, metadata } of EntityUtilities.resolveProperties(this.entity)) {
            if (Reflect.has(res, key) && EntityUtilities.resolveCondition(metadata.locked, values, this.injector, undefined, 'update')) {
                Reflect.deleteProperty(res, key);
            }
        }
        return res;
    }

    // zibri's CrudController writes an entity with files only from multipart bodies, also when none of them changed. A
    // relation to many entities is sent as their ids.
    private resolveBody(values: Partial<T>): Partial<T> | FormData {
        const body: Partial<T> = EntityUtilities.resolveWithRelationIds(this.entity, values);
        return EntityFormDataUtilities.hasFiles(this.entity) ? EntityFormDataUtilities.resolveFormData(this.entity, body) : body;
    }

    // the baseUrl is the type of the entities: unlike the name of their class, it survives minifying, and the changes
    // of a type are the ones of its url. A multipart body is kept offline with its values as json, which the entity
    // shows as until it is synced.
    private resolveWriteContext(entity: Partial<T>, values?: Partial<T>): HttpContext | undefined {
        const body: unknown = values != undefined && EntityFormDataUtilities.hasFiles(this.entity)
            ? EntityFormDataUtilities.resolveJsonValues(values)
            : undefined;
        return this.offlineWrites?.resolveWriteContext(this.baseUrl, this.getLabel(entity), body);
    }
}