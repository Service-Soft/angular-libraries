import { booleanAttribute, Component, inject, input, InputSignal, InputSignalWithTransform, output, OutputEmitterRef } from '@angular/core';
import { faEllipsisVertical } from '@fortawesome/free-solid-svg-icons/faEllipsisVertical';
import { ENTITY_FORM_CONFIG, EntityFormConfig } from '@service-soft/ngx-entity/form';
import { EntityAction } from '@service-soft/ngx-entity/service';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { MenuComponent, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';

import { EntityEditorActionView } from './entity-editor-action-view.model';

/**
 * The button at the heading of the editor that opens the menu of the actions of the entity, away from the buttons that
 * save or leave, so they don't crowd them, or nothing while there are none. Internal to the editor.
 */
@Component({
    selector: 'ngx-entity-editor-actions',
    templateUrl: './entity-editor-actions.component.html',
    imports: [ButtonComponent, IconComponent, MenuComponent, MenuItemComponent, MenuTriggerDirective],
    host: { class: 'contents' }
})
export class EntityEditorActionsComponent<T> {
    /**
     * The actions, each with whether it can be done.
     */
    readonly actions: InputSignal<EntityEditorActionView<T>[]> = input.required<EntityEditorActionView<T>[]>();

    /**
     * Whether none can be done right now, like while the entity is saved.
     */
    readonly disabled: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether an action runs, which the button that opens the actions shows with a spinner in place of its icon.
     */
    readonly running: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Emits the action the user chose.
     */
    readonly chosen: OutputEmitterRef<EntityAction<T>> = output<EntityAction<T>>();

    /**
     * The texts of the editor.
     */
    protected readonly labels: EntityFormConfig = inject(ENTITY_FORM_CONFIG);

    /**
     * The icon of the button.
     */
    protected readonly icon: IconDefinition = faEllipsisVertical;
}