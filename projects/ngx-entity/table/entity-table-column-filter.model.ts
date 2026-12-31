import { InputOption } from '@service-soft/ui/input';

/**
 * How a column of an entity table filters, in place of what its property says: by another key, like the joinColumn of
 * a relation, which the filter config of the service names, and with options the table loads.
 */
export type EntityTableColumnFilter = {
    /**
     * The key the filter config names and the request sends, the key of the column by default, or the joinColumn of a
     * relation to one entity. A path, like `'supplier.name'`, filters by a property inside the object property of the
     * column, which the filter config names inside the object, like `{ supplier: { name: 'iLike' } }`, and the request
     * sends as `{ supplier: { name: '…' } }`.
     */
    key?: string,
    /**
     * Loads the options to choose from, like the customers by their names, once the table shows. It runs in the
     * injection context of the table. With them, the column is a select for `equals` of the filter config, and a multi
     * select for `oneOf`.
     */
    options?: () => Promise<InputOption<unknown>[]>
};