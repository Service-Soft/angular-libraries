import { EntityEditorConflict } from './entity-editor-conflict.model';

/**
 * The values of the form of an editor, and where they differ from ones saved meanwhile. Internal to the editor.
 */
export type EntityEditorMerge<T> = {
    /**
     * The values of the form.
     */
    value: Partial<T>,
    /**
     * The values the user changed that someone else saved differently meanwhile.
     */
    conflicts: EntityEditorConflict[]
};