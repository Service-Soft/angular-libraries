import { FilterConfig, PaginationResult } from 'zibri-contract';

/**
 * What a whole list is paged by in the browser: the page, its size, and what it is filtered and ordered by, as zibri
 * takes them.
 */
export type EntityListQuery = {
    /**
     * The page, from 1.
     */
    page: number,
    /**
     * How many entities a page holds.
     */
    limit: number,
    /**
     * The values the entities are filtered by, by the matches of the filter config.
     */
    filter?: object,
    /**
     * The directions the entities are ordered by, the first property first.
     */
    order?: object
};

/**
 * A property the list is ordered by.
 */
type OrderKey = {
    /**
     * The keys to the property, of the entity or of an object inside it.
     */
    path: string[],
    /**
     * The direction it orders by.
     */
    direction: 'ASC' | 'DESC'
};

/**
 * Pages a whole list in the browser like zibri pages one on the server, for a route that answers every entity at once.
 */
export abstract class EntityListUtilities {
    /**
     * Resolves a page of a whole list: the entities that meet every filter, in the order, and how many meet them on all
     * pages together. An empty text or list filters nothing, like in zibri.
     * @param items - Every entity.
     * @param query - The page, its size, and what the list is filtered and ordered by.
     * @param config - What the list may be filtered by, the filter config of the service.
     * @returns The entities of the page and how many there are.
     * @throws {Error} For a filter the browser doesn't apply like zibri: `fuzzy`, which only the server finds, and one of
     * an object inside the entity.
     */
    static resolvePage<T extends object>(items: T[], query: EntityListQuery, config: FilterConfig<T> | undefined): PaginationResult<T> {
        const filter: object = query.filter ?? {};
        const filtered: T[] = items.filter(item => Object.keys(filter).every(key => {
            const match: unknown = config == undefined ? undefined : Reflect.get(config, key);
            return this.meetsFilter(Reflect.get(item, key), Reflect.get(filter, key), match, key);
        }));
        const order: OrderKey[] = this.resolveOrderKeys(query.order ?? {}, []);
        // sort is stable, so the entities equal in every key keep the order of the route.
        const ordered: T[] = order.length === 0 ? filtered : [...filtered].sort((a, b) => this.compareByOrder(a, b, order));
        const start: number = (query.page - 1) * query.limit;
        return { items: ordered.slice(start, start + query.limit), totalAmount: filtered.length };
    }

    private static meetsFilter(value: unknown, filter: unknown, match: unknown, key: string): boolean {
        if (this.isEmptyFilter(filter)) {
            return true;
        }
        switch (match) {
            case 'equals': {
                return this.compare(value, filter) === 0;
            }
            case 'iLike': {
                return typeof value === 'string' && typeof filter === 'string' && value.toLowerCase().includes(filter.toLowerCase());
            }
            case 'oneOf': {
                const values: unknown[] = Array.isArray(value) ? value : [value];
                return Array.isArray(filter) && values.some(item => filter.some(candidate => this.compare(item, candidate) === 0));
            }
            case 'includes': {
                const values: unknown[] = Array.isArray(value) ? value : [];
                return Array.isArray(filter) && filter.every(candidate => values.some(item => this.compare(item, candidate) === 0));
            }
            case 'range': {
                const range: object = typeof filter === 'object' && filter != undefined ? filter : {};
                const from: unknown = Reflect.get(range, 'from');
                const to: unknown = Reflect.get(range, 'to');
                return value != undefined
                    && (from == undefined || this.compare(value, from) >= 0)
                    && (to == undefined || this.compare(value, to) <= 0);
            }
            default: {
                throw new Error(`A whole list can't be filtered by "${key}" in the browser: `
                    + 'only by equals, iLike, oneOf, includes and range of a property of the entity.');
            }
        }
    }

    // an empty text or list filters nothing, so the empty fields of a table can be sent as they are.
    private static isEmptyFilter(filter: unknown): boolean {
        return filter == undefined || filter === '' || (Array.isArray(filter) && filter.length === 0);
    }

    // nested like the entity, in the order of the keys, as zibri takes it.
    private static resolveOrderKeys(order: object, path: string[]): OrderKey[] {
        return Object.entries(order).flatMap(([key, direction]: [string, unknown]) => {
            if (direction === 'ASC' || direction === 'DESC') {
                return [{ path: [...path, key], direction }];
            }
            return typeof direction === 'object' && direction != undefined ? this.resolveOrderKeys(direction, [...path, key]) : [];
        });
    }

    private static compareByOrder<T extends object>(a: T, b: T, order: OrderKey[]): number {
        for (const { path, direction } of order) {
            const left: unknown = this.getValue(a, path);
            const right: unknown = this.getValue(b, path);
            // no value comes last going up and first going down, like in Postgres.
            const result: number = left == undefined || right == undefined
                ? Number(left == undefined) - Number(right == undefined)
                : this.compare(left, right);
            if (result !== 0) {
                return direction === 'ASC' ? result : -result;
            }
        }
        return 0;
    }

    private static getValue(entity: object, path: string[]): unknown {
        let value: unknown = entity;
        for (const key of path) {
            value = typeof value === 'object' && value != undefined ? Reflect.get(value, key) : undefined;
        }
        return value;
    }

    // a date by its moment, a text in the order of a dictionary, a number and a boolean by their value.
    private static compare(a: unknown, b: unknown): number {
        const left: unknown = a instanceof Date ? a.getTime() : a;
        const right: unknown = b instanceof Date ? b.getTime() : b;
        if (typeof left === 'string' && typeof right === 'string') {
            return left.localeCompare(right);
        }
        if (left === right) {
            return 0;
        }
        return Number(left) < Number(right) ? -1 : 1;
    }
}