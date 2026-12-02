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
import { HeadingLevel } from '@service-soft/ui/heading';
import { StepComponent, StepperBeforeNext, StepperComponent } from '@service-soft/ui/stepper';
import { EBilanzContentModel, EBilanzFindingModel, EBilanzPreviewModel, EBilanzStateModel } from 'zibri-contract';

import { EBilanzContentTab } from './e-bilanz-content-tab.type';
import { EBilanzErrorComponent } from './e-bilanz-error.component';
import { EBilanzFilingComponent } from './e-bilanz-filing.component';
import { EBilanzFindingTarget } from './e-bilanz-finding-target.model';
import { EBilanzFindingsComponent } from './e-bilanz-findings.component';
import { EBilanzNoticesComponent } from './e-bilanz-notices.component';
import { EBilanzOutcome } from './e-bilanz-outcome.model';
import { EBilanzPhase } from './e-bilanz-phase.type';
import { EBilanzPreparationComponent } from './e-bilanz-preparation.component';
import { EBilanzReviewComponent } from './e-bilanz-review.component';
import { EBilanzTestComponent } from './e-bilanz-test.component';
import { EBilanzTransmissionComponent } from './e-bilanz-transmission.component';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

// the content of a step is headed one level below the step, and a heading of level 6 has no level below.
const SUB_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

// the steps after the review need what was reviewed to be prepared, as the books state it now.
const PREPARED_PHASES: Set<EBilanzPhase> = new Set(['prepared', 'tested', 'filed']);

/**
 * The filing of an E-Bilanz: what it says about how far it is filed, what a step was answered with, where its
 * transmissions stand, and its four steps, preparing, reviewing, testing and filing it. The step after the review only
 * opens once the E-Bilanz is prepared as the books state it, and the steps say why otherwise. What a step was answered
 * with is emitted on `answered`, a preparation on `prepared`, the element of a finding on `chosen`, and the button of
 * the last step on `finished`. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-steps',
    templateUrl: './e-bilanz-steps.component.html',
    imports: [
        EBilanzErrorComponent,
        EBilanzFilingComponent,
        EBilanzFindingsComponent,
        EBilanzNoticesComponent,
        EBilanzPreparationComponent,
        EBilanzReviewComponent,
        EBilanzTestComponent,
        EBilanzTransmissionComponent,
        StepComponent,
        StepperComponent
    ],
    host: { class: 'grid gap-4' }
})
export class EBilanzStepsComponent {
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
     * Whether to say that sending needs the certificate as well, to a user who uploads it.
     */
    readonly certificateMissing: InputSignal<boolean> = input.required<boolean>();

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
     * The index of the step that shows.
     */
    readonly step: ModelSignal<number> = model.required<number>();

    /**
     * The last preview, which shows in place of the latest preparation.
     */
    readonly preview: ModelSignal<EBilanzPreviewModel | undefined> = model.required<EBilanzPreviewModel | undefined>();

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
    protected readonly contentLevel: Signal<HeadingLevel> = computed(() => SUB_LEVELS[this.headingLevel()]);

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
     * Opens the step after the preparation and the review only once the E-Bilanz is prepared as the books state it,
     * and says why otherwise. The test opens the last step without being sent, for whoever files it by hand.
     * @param index - The index of the current step.
     * @returns Whether the stepper goes on.
     */
    protected readonly beforeNext: StepperBeforeNext = index => {
        const phase: EBilanzPhase = EBilanzViewUtilities.resolvePhase(this.state());
        if (index > 1 || PREPARED_PHASES.has(phase)) {
            return true;
        }
        this.stepReason.set(phase === 'outdated' ? this.labels.common.outdatedReason : this.labels.common.notPreparedReason);
        return false;
    };

    /**
     * Moves the focus to what the steps were answered with, above the steps: the step can change once the E-Bilanz
     * loaded again, and the button that had the focus can be hidden with its step.
     */
    focusMessage(): void {
        this.message()?.nativeElement.focus();
    }
}