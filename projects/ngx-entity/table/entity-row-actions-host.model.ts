/**
 * What the table whose template holds ngx-entity-row-actions does for them. Internal to the table.
 */
export type EntityRowActionsHost = {
    /**
     * Loads the page again, after an action with `after` ran.
     */
    reload: () => void,
    /**
     * Resolves the first value of a row the table shows, which the names of the buttons end with. None for a row it
     * doesn't show, or a table without columns.
     */
    resolveRowName: (row: unknown) => string | undefined
};