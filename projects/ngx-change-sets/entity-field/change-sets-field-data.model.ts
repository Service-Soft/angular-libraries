/**
 * The `data` of a `@Property.custom` of ngx-entity whose field is the ChangeSetsFieldComponent: where its change sets
 * are undone, and what the user may do with them.
 */
export type ChangeSetsFieldData = {
    /**
     * The url the ChangeSetService sends the requests to, like '/api/orders'. It differs between types of entities.
     */
    changeSetsApiBaseUrl: string,
    /**
     * Whether the user can undo change sets, never while the field is read only. The default comes from
     * provideChangeSetsConfig.
     */
    canResetAndRollback?: boolean,
    /**
     * Whether the name of who made a change set opens it, with openCreatedBy of the ChangeSetService. The default comes
     * from provideChangeSetsConfig.
     */
    canOpenCreatedBy?: boolean
};