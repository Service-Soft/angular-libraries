import { EntityCallbackSet } from '@service-soft/entity-form-definitions';

import { CustomFieldLoader } from './custom-property-metadata.model';
import { EntityRelationTarget } from './entity-relation-target.model';

/**
 * What the definitions an api serves need from the app: the callbacks they reference, the entities their relations
 * name, and the components of their custom fields.
 */
export type EntityDefinitionsConfig = {
    /**
     * The callbacks the definitions reference, each set defined with EntityCallbacksUtilities.define in code the app
     * shares with the api.
     */
    callbacks: EntityCallbackSet[],
    /**
     * The class and the service of each entity the relations of the definitions name, by that name, like
     * `{ Team: { target: () => Team, service: () => TeamService } }`. A class can't be found by its name, which the
     * build of an app shortens.
     */
    relations: Record<string, EntityRelationTarget>,
    /**
     * The component of each custom field the definitions name, by that name, like
     * `{ 'journal-entry': async () => (await import('./journal-entry-field.component')).JournalEntryFieldComponent }`. A
     * component can't be sent, so a definition names it.
     */
    components: Record<string, CustomFieldLoader>
};