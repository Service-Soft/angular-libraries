import { PropertyShape } from '@service-soft/entity-form-definitions/internal';

import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * What a property of an entity says about itself, by its `type`.
 */
export type PropertyMetadata<T> = PropertyShape<T, EntityMetadataMode>;