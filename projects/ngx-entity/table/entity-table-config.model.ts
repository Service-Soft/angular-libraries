import type { EntityExportFormat } from '@service-soft/ngx-entity/export';

import { EntityTableEdit } from './entity-table-edit.type';

/**
 * The texts of entity tables, and where they create and edit their entities unless they say so themselves.
 */
export type EntityTableConfig = {
    /**
     * The text of a boolean that is true, and the option of its filter.
     */
    yesLabel: string,
    /**
     * The text of a boolean that is false, and the option of its filter.
     */
    noLabel: string,
    /**
     * The button above the table that creates an entity.
     */
    createLabel: string,
    /**
     * The button of a row that deletes its entity.
     */
    deleteLabel: string,
    /**
     * What screen readers call the menu of a row that has three or more actions, followed by the first value of the row.
     */
    rowActionsLabel: string,
    /**
     * The button above the table that opens the menu of what can be done with the selected entities.
     */
    bulkActionsLabel: string,
    /**
     * The item of that menu that deletes the selected entities canDelete allows.
     */
    deleteSelectedLabel: string,
    /**
     * The question before deleting the selected entities.
     */
    deleteSelectedTitle: string,
    /**
     * The text below that question.
     */
    deleteSelectedParagraphs: string[],
    /**
     * The button of a question about the selected entities that doesn't do what it asks.
     */
    bulkCancelLabel: string,
    /**
     * What the form of a new entity shows in place of the table of a relation to many others, which can only be added
     * once the entity is created.
     */
    createFirstLabel: string,
    /**
     * The button above the table that imports entities from a json file.
     */
    importLabel: string,
    /**
     * The buttons above the table that export the selected entities, by their format.
     */
    exportLabels: Record<EntityExportFormat, string>,
    /**
     * The name of an exported file, without its extension.
     */
    exportFileName: string,
    /**
     * What separates the fields of a row of an exported csv, like ';' for spreadsheets in languages with a decimal comma.
     */
    csvSeparator: string,
    /**
     * Where a table edits its entities unless it says so itself, undefined for neither.
     */
    edit: EntityTableEdit | undefined,
    /**
     * Where a table creates an entity unless it says so itself, undefined for where it edits.
     */
    create: EntityTableEdit | undefined,
    /**
     * Whether the table asks before it imports the entities of a file.
     */
    confirmImport: boolean,
    /**
     * The question before importing.
     */
    importTitle: string,
    /**
     * The text below that question.
     */
    importParagraphs: string[],
    /**
     * The button that imports.
     */
    importConfirmLabel: string,
    /**
     * The button that doesn't import.
     */
    importCancelLabel: string
};