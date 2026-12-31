import { Component, ElementRef, input, InputSignal, Signal, viewChild } from '@angular/core';
import { CalloutComponent } from '@service-soft/ui/callout';

/**
 * The problems of an entity as a whole, below its fields and above the buttons that save, which screen readers
 * announce. While it blocks, an input the browser checks keeps the form from submitting, and hands the focus the form
 * gives it on to the problems. Internal to the entity form.
 */
@Component({
    selector: 'ngx-entity-form-problems',
    templateUrl: './entity-form-problems.component.html',
    imports: [CalloutComponent],
    host: { class: 'block' }
})
export class EntityFormProblemsComponent {
    /**
     * The messages of the problems.
     */
    readonly messages: InputSignal<string[]> = input.required<string[]>();

    /**
     * Whether the form may not submit, while a rule of the entity finds one of them.
     */
    readonly blocking: InputSignal<boolean> = input.required<boolean>();

    private readonly callout: Signal<ElementRef<HTMLElement> | undefined> = viewChild('callout', { read: ElementRef });

    /**
     * Moves the focus the form gives the input the browser checks to the problems.
     */
    protected focusProblems(): void {
        this.callout()?.nativeElement.focus();
    }
}