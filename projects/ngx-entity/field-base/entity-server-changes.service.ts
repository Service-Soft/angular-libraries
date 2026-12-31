import { Injectable, Signal, signal, WritableSignal } from '@angular/core';

/**
 * Whether a field of an editor saved a change on the server right away, without Save, like the table of a has-many
 * relation, or a field of your own that sends what it changes itself. The entity may show what changed, like the number
 * of its other entities, so the dialog of the editor closes with the entity loaded again, also when the user cancels,
 * and a table of the entities loads its page again. Every ngx-entity-editor provides one: a field of your own injects
 * it, optional outside of an editor, and calls markChanged once the server saved its change.
 */
@Injectable()
export class EntityServerChanges {
    private readonly changedByField: WritableSignal<boolean> = signal(false);

    /**
     * Whether a field saved a change on the server right away.
     */
    readonly changed: Signal<boolean> = this.changedByField.asReadonly();

    /**
     * Notes that a field saved a change on the server right away.
     */
    markChanged(): void {
        this.changedByField.set(true);
    }
}