import { EntityFormMode as EntityFormModeDefinition } from '@service-soft/entity-form-definitions';

/**
 * Whether a form creates an entity or edits one, which decides the fields it leaves out, and which its conditions get.
 */
export type EntityFormMode = EntityFormModeDefinition;