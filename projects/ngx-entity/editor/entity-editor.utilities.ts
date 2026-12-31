import { EntityClass, EntityUtilities } from '@service-soft/ngx-entity/entity';

import { EntityEditorConflict } from './entity-editor-conflict.model';
import { EntityEditorMerge } from './entity-editor-merge.model';

/**
 * Merges what the user changes in an editor with what is saved meanwhile. Internal to the editor.
 */
export abstract class EntityEditorUtilities {
    /**
     * Resolves the values of a form once the entity changed on the server while the user edited it: the values the
     * user changed stay, the others are the ones saved. A value both changed to something else is a conflict, which
     * stays one until the user changes the value again or the server saves theirs.
     * @param entity - The class of the entity.
     * @param base - The entity as the server had it before.
     * @param previous - The values of the form, and their conflicts.
     * @param theirs - The entity as the server has it now.
     * @returns The values of the form, and their conflicts.
     */
    static resolveMerge<T extends object>(
        entity: EntityClass<T>,
        base: Partial<T>,
        previous: EntityEditorMerge<T>,
        theirs: Partial<T>
    ): EntityEditorMerge<T> {
        const mine: Partial<T> = previous.value;
        const serverChanged: Set<string> = new Set(Object.keys(EntityUtilities.resolveChanges(entity, base, theirs)));
        const differing: Set<string> = new Set(Object.keys(EntityUtilities.resolveChanges(entity, theirs, mine)));
        // a conflict the user didn't resolve yet is one as long as the values differ, even when the server didn't
        // change the value again.
        const open: Set<string> = new Set(this.findOpenConflicts(previous).map(({ key }) => key));
        const value: Partial<T> = { ...theirs };
        const conflicts: EntityEditorConflict[] = [];
        for (const key of Object.keys(EntityUtilities.resolveChanges(entity, base, mine))) {
            Reflect.set(value, key, Reflect.get(mine, key));
            if (differing.has(key) && (serverChanged.has(key) || open.has(key))) {
                conflicts.push({ key, mine: Reflect.get(mine, key), theirs: Reflect.get(theirs, key) });
            }
        }
        return { value, conflicts };
    }

    /**
     * Finds the conflicts the user didn't resolve: those whose value the user didn't change since.
     * @param merge - The values of the form, and their conflicts.
     * @returns The conflicts.
     */
    static findOpenConflicts<T>(merge: EntityEditorMerge<T>): EntityEditorConflict[] {
        return merge.conflicts.filter(({ key, mine }) => EntityUtilities.isEqual(Reflect.get(merge.value, key), mine));
    }
}