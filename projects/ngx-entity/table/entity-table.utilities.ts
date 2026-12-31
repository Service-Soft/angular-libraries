import { Injector, runInInjectionContext } from '@angular/core';
import { EntityProperty, EntityTextLabels, EntityTextUtilities, EntityUtilities, PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { InputOption } from '@service-soft/ui/input';
import { TableColumn, TableColumnFilter, TableFilters, TableOrder } from '@service-soft/ui/table';
import { FilterConfig, FilterValue, OrderConfig, OrderValue } from 'zibri-contract';

import { EntityTableColumn, EntityTableColumnInput } from './entity-table-column.model';

// the matches of zibri a text input can fill in.
const TEXT_MATCHES: Set<unknown> = new Set(['iLike', 'fuzzy', 'equals']);

// the kinds of properties a table only orders by when the order config names them: zibri doesn't order by them, or
// what a custom one holds is unknown.
const UNORDERED_TYPES: Set<PropertyMetadata<unknown>['type']> = new Set([
    'oneToMany',
    'manyToMany',
    'object',
    'array',
    'dateRange',
    'file',
    'custom',
    'oneOf'
]);

// the matches of zibri a select of options can fill in: one of them for equals, several for oneOf.
const OPTIONS_MATCHES: Set<unknown> = new Set(['oneOf', 'equals']);

/**
 * How many entities of a relation the filter of its column offers at most, the first ones the server answers.
 */
export const RELATION_OPTIONS_LIMIT: number = 100;

/**
 * Turns the properties of an entity into the columns of a ui-table, and what the user asks of the table into what
 * zibri takes.
 */
export abstract class EntityTableUtilities {
    /**
     * Resolves the columns of the table: the header from the displayName, the text formatted by the type of the
     * property, sortable by the order config and filtered by the filter config of the service.
     * @param properties - The properties of the entity.
     * @param columns - The columns, by key or with what they change.
     * @param filter - What the list may be filtered by, the filter of the controller.
     * @param order - What the list may be ordered by, undefined for every column, false for none.
     * @param config - The texts of booleans.
     * @param locale - The locale numbers and dates are formatted in.
     * @param injector - The injector of the table, which the functions of the properties and the columns run in.
     * @param options - The options of the filters that load them, by the key of their column, see resolveFilterOptions.
     * A column whose options aren't loaded yet has no filter.
     * @returns The columns.
     * @throws {Error} When a column names a property without a decorator.
     */
    static resolveColumns<T extends object>(
        properties: EntityProperty<T>[],
        columns: EntityTableColumnInput<T>[],
        filter: FilterConfig<T> | undefined,
        order: OrderConfig<T> | false | undefined,
        config: EntityTextLabels,
        locale: string,
        injector: Injector,
        options: Readonly<Record<string, InputOption<unknown>[]>> = {}
    ): TableColumn<T>[] {
        return columns.map(input => {
            const column: EntityTableColumn<T> = this.getColumn(input);
            const value: ((row: T) => string) | undefined = column.value;
            const property: EntityProperty<T> = this.findProperty(properties, column);
            const metadata: PropertyMetadata<T> = property.metadata;
            const filterKey: string = this.resolveFilterKey(column, property);
            const match: unknown = filter == undefined ? undefined : EntityUtilities.getValueAtPath(filter, filterKey);
            const filterMetadata: PropertyMetadata<unknown> | undefined = this.findFilterMetadata(property, filterKey);
            return {
                key: column.key,
                label: column.label ?? EntityUtilities.resolveText(metadata.displayName, injector),
                value: value == undefined
                    ? row => EntityTextUtilities.resolveText(metadata, Reflect.get(row, column.key), row, config, locale, injector)
                    : row => runInInjectionContext(injector, () => value(row)),
                cell: column.cell,
                // zibri orders by every plain property by default, but by a relation only when its config says how, by
                // the properties inside an object, not the object, and never by an array.
                sortable: order === undefined
                    ? !EntityUtilities.isToOneRelation(metadata) && !UNORDERED_TYPES.has(metadata.type)
                    : order !== false && Reflect.get(order, column.key) === true,
                filter: filterMetadata == undefined
                    ? undefined
                    : this.resolveFilterInput(filterMetadata, match, config, options[column.key]),
                // a number named by a label reads like a text
                align: column.align
                    ?? (metadata.type === 'number' && metadata.enum == undefined && metadata.options == undefined ? 'end' : 'start')
            };
        });
    }

    /**
     * Resolves the order zibri takes from the order of the table.
     * @param order - The order of the table, if any.
     * @returns The order, empty for none.
     */
    static resolveOrder<T, O extends OrderConfig<T>>(order: TableOrder | undefined): OrderValue<T, O> {
        const value: OrderValue<T, O> = {};
        if (order != undefined) {
            Reflect.set(value, order.key, order.direction);
        }
        return value;
    }

    /**
     * Resolves the filter zibri takes from the filters of the table, by the keys the columns filter by. A oneOf takes a
     * list, which a single chosen value is put into.
     * @param filters - The filters of the table, by the key of their column.
     * @param config - What the list may be filtered by.
     * @param keys - The keys the columns filter by, by the key of the column, see resolveFilterKeys. A column missing in
     * it filters by its own key.
     * @returns The filter.
     */
    static resolveFilter<T, F extends FilterConfig<T>>(
        filters: TableFilters,
        config: F | undefined,
        keys: Readonly<Record<string, string>> = {}
    ): FilterValue<T, F> {
        let value: FilterValue<T, F> = {};
        for (const [column, filter] of Object.entries(filters)) {
            const key: string = keys[column] ?? column;
            const match: unknown = config == undefined ? undefined : EntityUtilities.getValueAtPath(config, key);
            // a path, like 'supplier.name', filters inside an object, like zibri's filter of an object property
            value = EntityUtilities.resolveWithValueAtPath(value, key, match === 'oneOf' && !Array.isArray(filter) ? [filter] : filter);
        }
        return value;
    }

    /**
     * Resolves the keys the columns filter by: the key of their filter, the joinColumn of a relation to one entity, or
     * their own key.
     * @param properties - The properties of the entity.
     * @param columns - The columns.
     * @returns The keys, by the key of the column.
     * @throws {Error} When a column names a property without a decorator.
     */
    static resolveFilterKeys<T extends object>(
        properties: EntityProperty<T>[],
        columns: EntityTableColumnInput<T>[]
    ): Record<string, string> {
        return Object.fromEntries(columns.map(input => {
            const column: EntityTableColumn<T> = this.getColumn(input);
            return [column.key, this.resolveFilterKey(column, this.findProperty(properties, column))];
        }));
    }

    /**
     * Resolves the options of the filters that load them: the ones of the filter of a column, and the entities of a
     * relation to one entity the filter config filters by its joinColumn with `equals` or `oneOf`, named by its label.
     * Of a relation, the first RELATION_OPTIONS_LIMIT entities.
     * @param properties - The properties of the entity.
     * @param columns - The columns.
     * @param filter - What the list may be filtered by.
     * @param injector - The injector of the table, which the options of a column load in and the services of the
     * relations come from.
     * @returns The options, by the key of their column.
     * @throws {Error} When a column names a property without a decorator.
     */
    static async resolveFilterOptions<T extends object>(
        properties: EntityProperty<T>[],
        columns: EntityTableColumnInput<T>[],
        filter: FilterConfig<T> | undefined,
        injector: Injector
    ): Promise<Record<string, InputOption<unknown>[]>> {
        const loaded: [string, InputOption<unknown>[]][] = [];
        // one after the other would wait for each relation in turn.
        await Promise.all(columns.map(async input => {
            const column: EntityTableColumn<T> = this.getColumn(input);
            const load: (() => Promise<InputOption<unknown>[]>) | undefined = this.findOptionsLoader(
                column,
                this.findProperty(properties, column),
                filter,
                injector
            );
            if (load != undefined) {
                loaded.push([column.key, await load()]);
            }
        }));
        return Object.fromEntries(loaded);
    }

    private static getColumn<T>(input: EntityTableColumnInput<T>): EntityTableColumn<T> {
        return typeof input === 'string' ? { key: input } : input;
    }

    private static findProperty<T>(properties: EntityProperty<T>[], column: EntityTableColumn<T>): EntityProperty<T> {
        const property: EntityProperty<T> | undefined = properties.find(candidate => candidate.key === column.key);
        if (property == undefined) {
            throw new Error(`The column "${column.key}" has no property with a decorator of ngx-entity.`);
        }
        return property;
    }

    private static resolveFilterKey<T>(column: EntityTableColumn<T>, property: EntityProperty<T>): string {
        return column.filter?.key ?? EntityUtilities.getValueKey(property);
    }

    // what the value a column filters by says about itself: the property a path names inside the object property of
    // the column, like 'supplier.name', or else the property of the column, which a key of its own, like the
    // joinColumn of a relation, filters as well. Undefined for a path that names no property.
    private static findFilterMetadata<T>(property: EntityProperty<T>, key: string): PropertyMetadata<unknown> | undefined {
        const [first, ...path] = key.split('.');
        if (path.length === 0) {
            return property.metadata;
        }
        let metadata: PropertyMetadata<unknown> | undefined = first === property.key ? property.metadata : undefined;
        for (const part of path) {
            metadata = metadata?.type === 'object'
                ? EntityUtilities.resolveProperties(metadata.cls()).find(candidate => candidate.key === part)?.metadata
                : undefined;
        }
        return metadata;
    }

    private static findOptionsLoader<T>(
        column: EntityTableColumn<T>,
        property: EntityProperty<T>,
        filter: FilterConfig<T> | undefined,
        injector: Injector
    ): (() => Promise<InputOption<unknown>[]>) | undefined {
        const options: (() => Promise<InputOption<unknown>[]>) | undefined = column.filter?.options;
        if (options != undefined) {
            return async () => await runInInjectionContext(injector, options);
        }
        const metadata: PropertyMetadata<T> = property.metadata;
        const key: string = this.resolveFilterKey(column, property);
        const match: unknown = filter == undefined ? undefined : EntityUtilities.getValueAtPath(filter, key);
        if (!EntityUtilities.isToOneRelation(metadata) || !OPTIONS_MATCHES.has(match)) {
            return undefined;
        }
        return async () => {
            const service: unknown = injector.get(metadata.service());
            if (!this.isEntityService(service)) {
                throw new TypeError(`The service of the relation "${property.key}" doesn't extend EntityService.`);
            }
            const related: object[] = (await service.resolvePage({ page: 1, limit: RELATION_OPTIONS_LIMIT })).items;
            return related
                .map(entity => ({ label: String(Reflect.get(entity, metadata.label) ?? ''), value: service.getId(entity) }))
                .sort((a, b) => a.label.localeCompare(b.label));
        };
    }

    // the service of a relation, of entities whose type the table doesn't know.
    private static isEntityService(service: unknown): service is EntityService<object> {
        return service instanceof EntityService;
    }

    // the input the table shows for the match of zibri, if the table has one for it: of the options, when the column
    // has them, else by the type of the property.
    private static resolveFilterInput<T>(
        metadata: PropertyMetadata<T>,
        match: unknown,
        config: EntityTextLabels,
        options: InputOption<unknown>[] | undefined
    ): TableColumnFilter | undefined {
        if (options != undefined) {
            return this.resolveOptionsFilter(options, match);
        }
        if (metadata.type === 'boolean' && match === 'equals') {
            return { type: 'select', options: [{ label: config.yesLabel, value: true }, { label: config.noLabel, value: false }] };
        }
        if ((metadata.type === 'string' || metadata.type === 'number') && metadata.enum != undefined) {
            return this.resolveOptionsFilter(EntityUtilities.resolveEnumMembers(metadata.enum, metadata.enumLabels), match);
        }
        if (match === 'range' && (metadata.type === 'number' || metadata.type === 'date')) {
            return { type: metadata.type === 'number' ? 'numberRange' : 'dateRange' };
        }
        return metadata.type === 'string' && TEXT_MATCHES.has(match) ? { type: 'text' } : undefined;
    }

    // one of the options for equals, any of them for oneOf.
    private static resolveOptionsFilter(options: InputOption<unknown>[], match: unknown): TableColumnFilter | undefined {
        switch (match) {
            case 'equals': {
                return { type: 'select', options };
            }
            case 'oneOf': {
                return { type: 'multiSelect', options };
            }
            default: {
                return undefined;
            }
        }
    }
}