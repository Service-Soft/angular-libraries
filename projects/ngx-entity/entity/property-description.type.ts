import { PropertyDescription as PropertyDescriptionShape } from '@service-soft/entity-form-definitions/internal';

import { EntityMetadataMode } from './entity-metadata-mode.model';
/**
 * The hint below the field of a property: the text itself, or a function of the values of the form that resolves it,
 * which runs in the injection context of the form, like `task => task.done === true ? 'When it was done' : 'When it
 * is due'`. It gets the values of the form, so any of them may still be missing.
 */
export type PropertyDescription<T> = PropertyDescriptionShape<T, EntityMetadataMode>;