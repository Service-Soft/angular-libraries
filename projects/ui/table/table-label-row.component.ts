import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, input, InputSignal, InputSignalWithTransform } from '@angular/core';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';

/**
 * The row of the label of ui-table, with its ui-table-actions next to it. Takes no room while it has neither. Internal
 * to the table.
 */
@Component({
    selector: 'ui-table-label-row',
    templateUrl: './table-label-row.component.html',
    imports: [HeadingComponent, NgTemplateOutlet],
    // shown by what is in it, not by being empty: a hidden label leaves ui-table-actions, which a wrapper like
    // ngx-entity-table always projects, even while none of its buttons is there, and which holds elements of the wrapper
    // that may be empty themselves, like the menu of what can be done with the selected entities
    host: {
        class: 'hidden flex-wrap items-center justify-end gap-2 px-3 py-2 has-[>p]:flex has-[>ui-heading]:flex '
            + 'has-[>ui-table-actions>:not(:empty)]:flex'
    }
})
export class TableLabelRowComponent {
    /**
     * The label of the table.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * The id of the label, which names the table.
     */
    readonly labelId: InputSignal<string> = input.required<string>();

    /**
     * Whether the label is left to the caption of the table, which only screen readers read.
     */
    readonly hideLabel: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The level of the heading the label is, or undefined for a label that is no heading.
     */
    readonly labelLevel: InputSignal<HeadingLevel | undefined> = input<HeadingLevel>();

    /**
     * Whether the label is marked as required.
     */
    readonly required: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });
}