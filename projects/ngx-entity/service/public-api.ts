// moved to the entity entry point, where a relation declares the actions of its table, and kept here for the imports
// of before
/**
 * The button of an editor and the question before it runs, as `@service-soft/ngx-entity/entity` exports them.
 */
export type { EntityAction, EntityActionAfter, EntityActionConfirm } from '@service-soft/ngx-entity/entity';
export * from './entity-form-data.utilities';
export * from './entity-list.utilities';
export * from './entity-offline-writes.model';
export * from './entity-offline-writes.provider';
export * from './entity-page-query.model';
export * from './entity-page-options-factory.provider';
export * from './entity-page-options.model';
export * from './entity-page-options.provider';
export * from './entity-service.provider';
export * from './entity.service';