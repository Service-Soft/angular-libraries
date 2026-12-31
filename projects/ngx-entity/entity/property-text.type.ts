import { PropertyText as PropertyTextShape } from '@service-soft/entity-form-definitions/internal';

import { EntityMetadataMode } from './entity-metadata-mode.model';
/**
 * A text of a property, like its label: the text itself, or a function that resolves it, which runs in the injection
 * context of the form or table that shows it, like `() => inject(BANK_CONFIG).labels.iban` for a text an app configures.
 */
export type PropertyText = PropertyTextShape<EntityMetadataMode>;