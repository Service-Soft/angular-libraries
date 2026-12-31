import { PositionShape } from '@service-soft/entity-form-definitions/internal';

import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * Where a field shows in the form of its entity. A field without a position comes after the ones with one, in the order
 * of the properties of the class. `tabName` is a text or a function that resolves it in the injection context of the
 * form, like `() => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.postingRules`.
 */
export type PropertyPosition = PositionShape<EntityMetadataMode>;