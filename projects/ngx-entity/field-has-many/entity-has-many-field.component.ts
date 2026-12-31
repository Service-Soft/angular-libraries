import { Component, computed, inject, runInInjectionContext, Signal } from '@angular/core';
import { EntityAction, EntityCondition, EntityProperty, EntityUtilities, OneToManyPropertyMetadata, PropertyMetadata, RelationCreateCondition } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective, EntityServerChanges } from '@service-soft/ngx-entity/field-base';
import { ENTITY_SERVICE, EntityService } from '@service-soft/ngx-entity/service';
import { ENTITY_TABLE_CONFIG, EntityTableColumnInput, EntityTableComponent, EntityTableConfig } from '@service-soft/ngx-entity/table';
import { FilterConfig, FilterValue } from 'zibri-contract';

/**
 * The field of a relation to many other entities, like the tasks of a project: a table of the ones that point to this
 * entity, which creates, edits and deletes them in dialogs, right away. A new entity has none yet, so its form says that
 * they can be added once it is saved. Its changes are EntityServerChanges, so the dialog of this entity closes with it
 * loaded again.
 */
@Component({
    selector: 'ngx-entity-has-many-field',
    templateUrl: './entity-has-many-field.component.html',
    imports: [EntityTableComponent],
    host: { class: 'block' }
})
export class EntityHasManyFieldComponent<T extends object> extends BaseEntityFieldDirective<T, never> {

    // the service of this entity, which the editor provides.
    private readonly parentService: EntityService<object> | null = inject(ENTITY_SERVICE, { optional: true });

    /**
     * Notes for the editor that the table saved a change of the other entities, which this entity may show.
     */
    protected readonly serverChanges: EntityServerChanges | null = inject(EntityServerChanges, { optional: true });

    /**
     * The texts of the table.
     */
    protected readonly labels: EntityTableConfig = inject(ENTITY_TABLE_CONFIG);

    /**
     * What the relation says about itself.
     */
    protected readonly metadata: Signal<OneToManyPropertyMetadata<T>> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'oneToMany') {
            throw this.resolveKindError('oneToMany');
        }
        return metadata;
    });

    /**
     * The service of the other entities.
     */
    protected readonly service: Signal<EntityService<object>> = computed(() => {
        const service: unknown = this.injector.get(this.metadata().service());
        if (!(service instanceof EntityService)) {
            throw new TypeError(`The service of the relation "${this.property().key}" doesn't extend EntityService.`);
        }
        return service;
    });

    /**
     * The columns of the table.
     */
    protected readonly columns: Signal<EntityTableColumnInput<object>[]> = computed(() => this.metadata().columns);

    /**
     * Whether the user may create other entities: never in a read-only field, like in an entity the user may only read,
     * else what the property allows.
     */
    protected readonly canCreate: Signal<boolean> = computed(() => {
        const canCreate: RelationCreateCondition = this.metadata().canCreate;
        return !this.readonly() && (typeof canCreate === 'boolean' ? canCreate : runInInjectionContext(this.injector, canCreate));
    });

    /**
     * Whether the user may change the other entities, like canCreate. The table runs a function of each in its own
     * injection context.
     */
    protected readonly canUpdate: Signal<EntityCondition<object>> = computed(() => !this.readonly() && this.metadata().canUpdate);

    /**
     * Whether the user may delete the other entities, like canCreate.
     */
    protected readonly canDelete: Signal<EntityCondition<object>> = computed(() => !this.readonly() && this.metadata().canDelete);

    /**
     * The actions of the dialog that edits another entity. None in a read-only field, which changes nothing.
     */
    protected readonly actions: Signal<EntityAction<object>[]> = computed(
        () => this.readonly() ? [] : runInInjectionContext(this.injector, this.metadata().actions)
    );

    /**
     * The id of this entity, undefined while it isn't created yet.
     */
    protected readonly parentId: Signal<string | undefined> = computed(() => this.parentService?.findId(this.entity()));

    /**
     * Whether this entity is created already, which the other entities need to point to it.
     */
    protected readonly created: Signal<boolean> = computed(() => this.parentId() != undefined);

    /**
     * The other entities that point to this one: the ones whose joinColumn is its id.
     */
    protected readonly filter: Signal<FilterValue<object, FilterConfig<object>>> = computed(() => {
        const filter: FilterValue<object, FilterConfig<object>> = {};
        Reflect.set(filter, this.resolveJoinColumn(), this.parentId());
        return filter;
    });

    /**
     * The values another entity starts with: the id of this one in its joinColumn.
     */
    protected readonly createValues: Signal<Partial<object>> = computed(() => {
        const values: Partial<object> = {};
        Reflect.set(values, this.resolveJoinColumn(), this.parentId());
        return values;
    });

    // the joinColumn of the manyToOne of the other entities that points back.
    private resolveJoinColumn(): string {
        const metadata: OneToManyPropertyMetadata<T> = this.metadata();
        const inverse: EntityProperty<object> | undefined = EntityUtilities.findProperty(metadata.target(), metadata.inverseSide);
        if (inverse?.metadata.type !== 'manyToOne') {
            throw new Error(`The inverseSide "${metadata.inverseSide}" of the relation "${this.property().key}" is no manyToOne.`);
        }
        return inverse.metadata.joinColumn;
    }
}