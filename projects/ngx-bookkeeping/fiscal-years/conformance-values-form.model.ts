import { EntityClass } from '@service-soft/ngx-entity/entity';

/**
 * The form of the values a conformance asks of a fiscal year, as `ngx-entity-form` renders it.
 */
export type ConformanceValuesForm = {
    /**
     * The name of the conformance, the key of its values in `conformanceValues`, like `hgb-corporation`.
     */
    conformance: string,
    /**
     * The class of its values, with what the api requires on its own required.
     */
    entity: EntityClass<object>
};