import { Component, inject, input, InputSignal, model, ModelSignal, output, OutputEmitterRef, signal, WritableSignal } from '@angular/core';
import { E_BILANZ_CONFIG, EBilanzReviewLabels } from '@service-soft/ngx-bookkeeping/api';
import { EBilanzContentModel, EBilanzFindingModel } from 'zibri-contract';

import { EBilanzContentTab } from './e-bilanz-content-tab.type';
import { EBilanzContentComponent } from './e-bilanz-content.component';
import { EBilanzFindingTarget } from './e-bilanz-finding-target.model';
import { EBilanzFindingsComponent } from './e-bilanz-findings.component';

/**
 * The step that reviews the E-Bilanz: what it needs, and its content, of the preview or of the latest preparation. A
 * finding emits the element it is about on `chosen`. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-review',
    templateUrl: './e-bilanz-review.component.html',
    imports: [EBilanzContentComponent, EBilanzFindingsComponent],
    host: { class: 'grid gap-4' }
})
export class EBilanzReviewComponent {
    /**
     * What the E-Bilanz needs.
     */
    readonly findings: InputSignal<EBilanzFindingModel[]> = input.required<EBilanzFindingModel[]>();

    /**
     * The content, of the preview or of the latest preparation, or undefined for none.
     */
    readonly content: InputSignal<EBilanzContentModel | undefined> = input.required<EBilanzContentModel | undefined>();

    /**
     * What the content is, like a preview.
     */
    readonly note: InputSignal<string> = input.required<string>();

    /**
     * How amounts are written, undefined until the settings are loaded.
     */
    readonly format: InputSignal<Intl.NumberFormat | undefined> = input.required<Intl.NumberFormat | undefined>();

    /**
     * The numbers of the accounts a finding about an account links to.
     */
    readonly accountNumbers: InputSignal<Set<string>> = input.required<Set<string>>();

    /**
     * What the ids of the E-Bilanz start with, unique on the page.
     */
    readonly idPrefix: InputSignal<string> = input.required<string>();

    /**
     * The tab of the content that shows.
     */
    readonly tab: ModelSignal<EBilanzContentTab> = model.required<EBilanzContentTab>();

    /**
     * Emits the element a finding is about, once the user chose it.
     */
    readonly chosen: OutputEmitterRef<EBilanzFindingTarget> = output<EBilanzFindingTarget>();

    /**
     * The texts of the review.
     */
    protected readonly labels: EBilanzReviewLabels = inject(E_BILANZ_CONFIG).labels.review;

    /**
     * The element of the finding the user chose last, whose row the content shows.
     */
    protected readonly revealed: WritableSignal<EBilanzFindingTarget | undefined> = signal(undefined);

    /**
     * Shows the element a finding is about, and emits it, so the E-Bilanz opens its step or tab and focuses it.
     * @param target - The element.
     */
    protected reveal(target: EBilanzFindingTarget): void {
        // a new object each time, so that the inputs it is passed to take each choice, also of the same finding, as the
        // user may have hidden its row or chosen other values of the statement of changes in fixed assets meanwhile
        this.revealed.set({ ...target });
        this.chosen.emit(target);
    }
}