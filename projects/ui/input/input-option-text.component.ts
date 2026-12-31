import { Component, input, InputSignal } from '@angular/core';

import { InputOption } from './input-option.model';

/**
 * What an option shows in the list an input opens: its label, and its description below it. Used by the inputs of ui with
 * such a list.
 */
@Component({
    selector: 'ui-input-option-text',
    templateUrl: './input-option-text.component.html',
    host: { class: 'grid min-w-0 wrap-break-word' }
})
export class InputOptionTextComponent {
    /**
     * The option.
     */
    readonly option: InputSignal<InputOption<unknown>> = input.required<InputOption<unknown>>();
}