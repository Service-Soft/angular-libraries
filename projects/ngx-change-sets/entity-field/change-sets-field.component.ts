import { Component, computed, inject, Signal } from '@angular/core';
import { CHANGE_SETS_CONFIG, ChangeSetsComponent, ChangeSetsConfig } from '@service-soft/ngx-change-sets/change-sets';
import { PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { ChangeSet, ChangeSetEntity } from 'zibri-contract';

import { ChangeSetsFieldConfig } from './change-sets-field-config.model';
import { CHANGE_SETS_FIELD_CONFIG } from './change-sets-field-config.provider';
import { ChangeSetsFieldData } from './change-sets-field-data.model';

/**
 * The change sets of an entity as a field of its form in ngx-entity, the component of a `@Property.custom` of its
 * `changeSets` whose `data` is ChangeSetsFieldData. Undoing a change set hands the form the entity the server answered,
 * which it shows and takes as saved. The user changes nothing else, so the change sets are never sent. An entity that
 * isn't created yet has none, so its form says that they show once it is saved.
 */
@Component({
    selector: 'ngx-change-sets-field',
    templateUrl: './change-sets-field.component.html',
    imports: [ChangeSetsComponent],
    host: { class: 'block' }
})
export class ChangeSetsFieldComponent extends BaseEntityFieldDirective<ChangeSetEntity, ChangeSet[]> {
    private readonly changeSetsConfig: ChangeSetsConfig = inject(CHANGE_SETS_CONFIG);

    /**
     * The texts of the field.
     */
    protected readonly labels: ChangeSetsFieldConfig = inject(CHANGE_SETS_FIELD_CONFIG);

    /**
     * What the property gives the field in its data.
     */
    protected readonly data: Signal<ChangeSetsFieldData> = computed(() => {
        const metadata: PropertyMetadata<ChangeSetEntity> = this.property().metadata;
        if (metadata.type !== 'custom') {
            throw this.resolveKindError('custom');
        }
        if (!this.isData(metadata.data)) {
            throw new TypeError(`The change sets field of "${this.property().key}" needs the changeSetsApiBaseUrl in its data.`);
        }
        return metadata.data;
    });

    /**
     * The entity whose change sets show, undefined while it isn't created yet.
     */
    protected readonly changeSetEntity: Signal<ChangeSetEntity | undefined> = computed(() => {
        const id: string | undefined = this.entity().id;
        return id == undefined ? undefined : { id, changeSets: this.value() ?? [] };
    });

    /**
     * Whether the user can undo change sets: never while the field is read only.
     */
    protected readonly canResetAndRollback: Signal<boolean> = computed(() => {
        return !this.readonly() && (this.data().canResetAndRollback ?? this.changeSetsConfig.canResetAndRollback);
    });

    /**
     * Whether the name of who made a change set opens it.
     */
    protected readonly canOpenCreatedBy: Signal<boolean> = computed(() => {
        return this.data().canOpenCreatedBy ?? this.changeSetsConfig.canOpenCreatedBy;
    });

    // data is whatever the property says, so only its url is required to be there.
    private isData(data: unknown): data is ChangeSetsFieldData {
        return typeof data === 'object' && data != undefined && typeof Reflect.get(data, 'changeSetsApiBaseUrl') === 'string';
    }
}