import { Component, computed, inject, input, InputSignal, Signal } from '@angular/core';
import { faCircleInfo } from '@fortawesome/free-solid-svg-icons/faCircleInfo';
import { ENTITY_FORM_CONFIG, EntityFormConfig } from '@service-soft/ngx-entity/form';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { PopoverComponent, PopoverTriggerDirective } from '@service-soft/ui/popover';

/**
 * The button of the editor that says how many fields the user changed, and lists them in a popover, or nothing while
 * none changed. Internal to the editor.
 */
@Component({
    selector: 'ngx-entity-editor-changes',
    templateUrl: './entity-editor-changes.component.html',
    imports: [ButtonComponent, IconComponent, PopoverComponent, PopoverTriggerDirective],
    host: { class: 'contents' }
})
export class EntityEditorChangesComponent {
    /**
     * The labels of the changed fields, in the order of the form.
     */
    readonly changedLabels: InputSignal<string[]> = input.required<string[]>();

    /**
     * The texts of the editor.
     */
    protected readonly labels: EntityFormConfig = inject(ENTITY_FORM_CONFIG);

    /**
     * The text of the button.
     */
    protected readonly changesLabel: Signal<string> = computed(() => this.labels.changesLabel(this.changedLabels().length));

    /**
     * The icon of the button.
     */
    protected readonly icon: IconDefinition = faCircleInfo;
}