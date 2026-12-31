import { Component,
    computed,
    ElementRef,
    inject,
    input,
    InputSignal,
    linkedSignal,
    model,
    ModelSignal,
    output,
    OutputEmitterRef,
    Signal,
    viewChild,
    WritableSignal } from '@angular/core';
import { E_BILANZ_CONFIG, EBilanzLabels } from '@service-soft/ngx-bookkeeping/api';
import { CalloutComponent } from '@service-soft/ui/callout';
import { HeadingLevel, HeadingUtilities } from '@service-soft/ui/heading';
import { StepComponent, StepperBeforeNext, StepperComponent } from '@service-soft/ui/stepper';
import { EBilanzCertificateSettingsModel,
    EBilanzContentModel,
    EBilanzFindingModel,
    EBilanzPreparationInputModel,
    EBilanzStateModel } from 'zibri-contract';

import { EBilanzContentTab } from './e-bilanz-content-tab.type';
import { EBilanzErrorComponent } from './e-bilanz-error.component';
import { EBilanzFiledElsewhereComponent } from './e-bilanz-filed-elsewhere.component';
import { EBilanzFilingComponent } from './e-bilanz-filing.component';
import { EBilanzFindingTarget } from './e-bilanz-finding-target.model';
import { EBilanzNoticesComponent } from './e-bilanz-notices.component';
import { EBilanzOutcome } from './e-bilanz-outcome.model';
import { EBilanzPreparationComponent } from './e-bilanz-preparation.component';
import { EBilanzReviewComponent } from './e-bilanz-review.component';
import { EBilanzTransmissionComponent } from './e-bilanz-transmission.component';

/**
 * The filing of an E-Bilanz: what it says about how far it is filed, what a step was answered with, where its
 * transmissions stand, and its three steps: the details, the review of the preview of them, and filing it. Next only
 * goes on from the details once they are complete, and from the review once the preview needs nothing more, and the
 * steps say why otherwise. What a step was answered with is emitted on `answered`, a preparation on `prepared`, the
 * element of a finding on `chosen`, and the button of the last step on `finished`. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-steps',
    templateUrl: './e-bilanz-steps.component.html',
    imports: [
        CalloutComponent,
        EBilanzErrorComponent,
        EBilanzFiledElsewhereComponent,
        EBilanzFilingComponent,
        EBilanzNoticesComponent,
        EBilanzPreparationComponent,
        EBilanzReviewComponent,
        EBilanzTransmissionComponent,
        StepComponent,
        StepperComponent
    ],
    host: { class: 'grid gap-4' }
})
export class EBilanzStepsComponent {
    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly message: Signal<ElementRef<HTMLElement> | undefined> = viewChild<ElementRef<HTMLElement>>('message');

    /**
     * The E-Bilanz of the fiscal year.
     */
    readonly state: InputSignal<EBilanzStateModel> = input.required<EBilanzStateModel>();

    /**
     * Whether the user may prepare and download the E-Bilanz.
     */
    readonly canPrepare: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user may send the E-Bilanz and mark it as filed by hand.
     */
    readonly canTransmit: InputSignal<boolean> = input.required<boolean>();

    /**
     * How amounts are written, undefined until the settings are loaded.
     */
    readonly format: InputSignal<Intl.NumberFormat | undefined> = input.required<Intl.NumberFormat | undefined>();

    /**
     * What the E-Bilanz needs.
     */
    readonly findings: InputSignal<EBilanzFindingModel[]> = input.required<EBilanzFindingModel[]>();

    /**
     * The content that shows: of the preview, or of the latest preparation.
     */
    readonly content: InputSignal<EBilanzContentModel | undefined> = input.required<EBilanzContentModel | undefined>();

    /**
     * What the content that shows is, like a preview.
     */
    readonly note: InputSignal<string> = input.required<string>();

    /**
     * The numbers of the accounts a finding about an account links to.
     */
    readonly accountNumbers: InputSignal<Set<string>> = input.required<Set<string>>();

    /**
     * What the fiscal year is called, like '2025'.
     */
    readonly fiscalYearLabel: InputSignal<string> = input.required<string>();

    /**
     * The first and the last day of the fiscal year, formatted.
     */
    readonly period: InputSignal<string> = input.required<string>();

    /**
     * What a step last said about a request the user sent, undefined for nothing.
     */
    readonly outcome: InputSignal<EBilanzOutcome | undefined> = input.required<EBilanzOutcome | undefined>();

    /**
     * The level of the headings of the steps.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * What the ids of the E-Bilanz start with, unique on the page.
     */
    readonly idPrefix: InputSignal<string> = input.required<string>();

    /**
     * Where the balance sheet the api proposes comes from, or undefined while it proposes none.
     */
    readonly proposalNote: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * Whether the preview of the details is loading, whose findings aren't known until then.
     */
    readonly previewPending: InputSignal<boolean> = input.required<boolean>();

    /**
     * Why the preview of the details failed, or undefined while it didn't.
     */
    readonly previewError: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * Whether a certificate is uploaded, undefined while it loads, which sending goes on to the step to do with once the
     * certificate or its PIN was saved.
     */
    readonly certificate: InputSignal<EBilanzCertificateSettingsModel | undefined> = input<EBilanzCertificateSettingsModel>();

    /**
     * The index of the step that shows.
     */
    readonly step: ModelSignal<number> = model.required<number>();

    /**
     * What a preview and a preparation send, as the details hold it, undefined while they are incomplete.
     */
    readonly preparationInput: ModelSignal<EBilanzPreparationInputModel | undefined>
        = model.required<EBilanzPreparationInputModel | undefined>();

    /**
     * The tab of the content that shows.
     */
    readonly contentTab: ModelSignal<EBilanzContentTab> = model.required<EBilanzContentTab>();

    /**
     * Emits what a step was answered with.
     */
    readonly answered: OutputEmitterRef<EBilanzOutcome> = output<EBilanzOutcome>();

    /**
     * Emits once the E-Bilanz was prepared.
     */
    readonly prepared: OutputEmitterRef<void> = output<void>();

    /**
     * Emits the element a finding is about, once the user chose it.
     */
    readonly chosen: OutputEmitterRef<EBilanzFindingTarget> = output<EBilanzFindingTarget>();

    /**
     * Emits once the user pressed the button of the last step.
     */
    readonly finished: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the E-Bilanz.
     */
    protected readonly labels: EBilanzLabels = inject(E_BILANZ_CONFIG).labels;

    /**
     * The level of the headings inside a step, one below the step.
     */
    protected readonly contentLevel: Signal<HeadingLevel> = computed(() => HeadingUtilities.resolveSubLevel(this.headingLevel()));

    /**
     * Why the step after the review didn't open, or an empty string. It starts over at every step.
     */
    protected readonly stepReason: WritableSignal<string> = linkedSignal({ source: this.step, computation: () => '' });

    /**
     * What the steps last announced, or an empty string, in a live region that always exists.
     */
    protected readonly announcement: Signal<string> = computed(() => {
        const outcome: EBilanzOutcome | undefined = this.outcome();
        return outcome?.kind === 'announcement' ? outcome.message : '';
    });

    /**
     * What a request was refused with, or why it failed, undefined for nothing.
     */
    protected readonly error: Signal<EBilanzOutcome | undefined> = computed(() => {
        const outcome: EBilanzOutcome | undefined = this.outcome();
        return outcome?.kind === 'announcement' ? undefined : outcome;
    });

    /**
     * Whether the user may neither download nor send the E-Bilanz, which the last step says.
     */
    protected readonly mayNotFile: Signal<boolean> = computed(() => !this.canPrepare() && !this.canTransmit());

    /**
     * Goes on from the details once they are complete, and from the review once the preview of them needs nothing
     * more, and says why otherwise, where the focus moves: to the findings of the review, else to the message above
     * the steps. Nothing is prepared or sent by going on.
     * @param index - The index of the current step.
     * @returns Whether the stepper goes on.
     */
    // the button is at the end of a long review, the findings and the message are at the top of it
    protected readonly beforeNext: StepperBeforeNext = index => {
        const reason: string | undefined = index === 0 ? this.findDetailsReason() : index === 1 ? this.findReviewReason() : undefined;
        if (reason == undefined) {
            this.stepReason.set('');
            return true;
        }
        // the findings say what is missing themselves
        const findings: HTMLElement | undefined = reason === this.labels.preparation.previewHasFindings
            ? this.element.querySelector<HTMLElement>('ngx-e-bilanz-findings') ?? undefined
            : undefined;
        this.stepReason.set(findings == undefined ? reason : '');
        (findings ?? this.message()?.nativeElement)?.focus();
        return false;
    };

    /**
     * Moves the focus to what the steps were answered with, above the steps: the step can change once the E-Bilanz
     * loaded again, and the button that had the focus can be hidden with its step.
     */
    focusMessage(): void {
        this.message()?.nativeElement.focus();
    }

    private findDetailsReason(): string | undefined {
        return this.preparationInput() == undefined ? this.labels.common.detailsMissing : undefined;
    }

    private findReviewReason(): string | undefined {
        if (this.previewPending()) {
            return this.labels.review.previewPending;
        }
        return this.findDetailsReason()
            ?? this.previewError()
            ?? (this.findings().length ? this.labels.preparation.previewHasFindings : undefined);
    }
}