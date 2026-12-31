import { RelationCondition as RelationConditionShape, RelationCreateCondition as RelationCreateConditionShape } from '@service-soft/entity-form-definitions/internal';

import { EntityMetadataMode } from './entity-metadata-mode.model';

/**
 * Whether the table of a relation to many entities may change or delete one of them: always the same, or a function of
 * the other entity, which runs in the injection context of the field, like one that asks the permissions of the user:
 * `invoice => invoice.issuedAt == undefined && inject(AuthService).hasPermission('invoices.write')`.
 */
export type RelationCondition<R> = RelationConditionShape<R, EntityMetadataMode>;

/**
 * Whether the table of a relation to many entities may create one: always the same, or a function that runs in the
 * injection context of the field, like one that asks the permissions of the user.
 */
export type RelationCreateCondition = RelationCreateConditionShape<EntityMetadataMode>;