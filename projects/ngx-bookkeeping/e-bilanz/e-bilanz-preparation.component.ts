import { Component,
    computed,
    effect,
    inject,
    input,
    InputSignal,
    linkedSignal,
    model,
    ModelSignal,
    Signal,
    untracked,
    WritableSignal } from '@angular/core';
import { BookkeepingAmountUtilities,
    E_BILANZ_CONFIG,
    EBilanzConfig,
    EBilanzCorrectionStatus,
    EBilanzPreparationLabels } from '@service-soft/ngx-bookkeeping/api';
import { HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputCardOption, InputCardsComponent } from '@service-soft/ui/input-cards';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { EBilanzAccountingStandard,
    EBilanzAccountingStandardProposalModel,
    EBilanzContentModel,
    EBilanzFilingModel,
    EBilanzFixedAssetInputModel,
    EBilanzPreparationInputModel,
    EBilanzRevisionStatus,
    EBilanzStateModel } from 'zibri-contract';

import { EBilanzFigureRowView } from './e-bilanz-figure-row-view.model';
import { EBilanzFiguresComponent } from './e-bilanz-figures.component';
import { EBilanzFigures } from './e-bilanz-figures.type';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * The details of the E-Bilanz of a fiscal year: the balance sheet it states, the figures of the statement of changes
 * in fixed assets the books don't hold, and once it is filed what a correction corrects. They stay editable until it is
 * filed, and start from what the latest preparation took. Without one, the balance sheet is the one the api proposes,
 * with `proposalNote` saying where that comes from, and what a correction corrects has no default, as only the user
 * knows. What a preview and a preparation send emits on `preparationInput`, undefined until the details are complete.
 * Its controls belong to the form of the step, so it has no form of its own. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-preparation',
    templateUrl: './e-bilanz-preparation.component.html',
    imports: [EBilanzFiguresComponent, InputCardsComponent, InputSelectComponent],
    host: { class: 'grid gap-3' }
})
export class EBilanzPreparationComponent {
    private readonly config: EBilanzConfig = inject(E_BILANZ_CONFIG);

    /**
     * The E-Bilanz of the fiscal year.
     */
    readonly state: InputSignal<EBilanzStateModel> = input.required<EBilanzStateModel>();

    /**
     * The content the figures are entered for: of the preview, or of the latest preparation.
     */
    readonly content: InputSignal<EBilanzContentModel | undefined> = input.required<EBilanzContentModel | undefined>();

    /**
     * Where the balance sheet proposed comes from, like the fiscal year it was filed for, or undefined while the api
     * proposes none.
     */
    readonly proposalNote: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * How amounts are written, whose decimals the figures have.
     */
    readonly format: InputSignal<Intl.NumberFormat> = input.required<Intl.NumberFormat>();

    /**
     * The level of the heading of the figures.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * What the ids of the E-Bilanz start with, unique on the page.
     */
    readonly idPrefix: InputSignal<string> = input.required<string>();

    /**
     * What a preview and a preparation send now, undefined until the user chose the balance sheet, and for a filed
     * E-Bilanz what the correction corrects, which the api requires then and refuses before.
     */
    readonly preparationInput: ModelSignal<EBilanzPreparationInputModel | undefined> = model<EBilanzPreparationInputModel>();

    /**
     * The texts of the details.
     */
    protected readonly labels: EBilanzPreparationLabels = this.config.labels.preparation;

    private readonly fiscalYearId: Signal<string> = computed(() => this.state().fiscalYearId);

    // what the inputs start from: what the latest preparation of the fiscal year took
    private readonly preparationKey: Signal<string> = computed(() => `${this.fiscalYearId()} ${this.state().preparationId ?? ''}`);

    private readonly proposal: Signal<EBilanzAccountingStandardProposalModel | undefined> = computed(() => {
        return this.state().accountingStandardProposal;
    });

    // only the balance sheets the books fit, so a wrong one can't be chosen
    private readonly accountingStandardChoices: Signal<EBilanzAccountingStandard[]> = computed(() => {
        return EBilanzViewUtilities.resolveAccountingStandardChoices(this.findProposedAccountingStandard());
    });

    /**
     * The balance sheets to choose from: the commercial one with its reconciliation alone where the api proposes it,
     * else the Einheitsbilanz and a tax balance sheet of its own.
     */
    protected readonly accountingStandardOptions: Signal<InputOption<EBilanzAccountingStandard>[]> = computed(() => {
        return this.accountingStandardChoices()
            .map(standard => ({ label: this.config.labels.common.accountingStandards[standard], value: standard }));
    });

    /**
     * Which balance sheet the E-Bilanz states: the one the user chose for the latest preparation while the books still
     * fit it, else the one the api proposes.
     */
    // read untracked: the state loads again after every change, like a mapping, which would drop what the user chose.
    // The choices are part of the source: once the books fit other balance sheets, like the commercial one alone after
    // a pension provision is valued by § 6a EStG, the choice of the user isn't among them, and the proposal takes its
    // place.
    protected readonly accountingStandard: WritableSignal<EBilanzAccountingStandard | undefined> = linkedSignal<
        string,
        EBilanzAccountingStandard | undefined
    >({
        source: computed(() => `${this.preparationKey()} ${this.accountingStandardChoices().join(' ')}`),
        computation: () => untracked(() => {
            const prepared: EBilanzAccountingStandard | undefined = this.findPreparedAccountingStandard();
            return prepared != undefined && this.accountingStandardChoices().includes(prepared)
                ? prepared
                : this.findProposedAccountingStandard();
        })
    });

    /**
     * The hint of the balance sheet: why the commercial one is the only one where it is, else the hint with where the
     * balance sheet comes from while it is the one proposed.
     */
    protected readonly accountingStandardHint: Signal<string> = computed(() => {
        if (this.findProposedAccountingStandard() === EBilanzAccountingStandard.COMMERCIAL) {
            return this.labels.accountingStandardCommercialHint;
        }
        const note: string | undefined = this.proposalNote();
        const proposed: boolean = EBilanzViewUtilities.findPreparation(this.state()) == undefined
            && this.accountingStandard() != undefined
            && this.accountingStandard() === this.findProposedAccountingStandard();
        return proposed && note != undefined ? `${note} ${this.labels.accountingStandardHint}` : this.labels.accountingStandardHint;
    });

    /**
     * Whether the E-Bilanz is filed, so a preparation corrects it and says how.
     */
    protected readonly filed: Signal<boolean> = computed(() => this.state().filed);

    /**
     * How a correction can correct the filed E-Bilanz, each with when it applies.
     */
    protected readonly revisionStatusOptions: InputCardOption<EBilanzCorrectionStatus>[] = EBilanzViewUtilities.getCorrectionStatuses()
        .map(status => ({
            label: this.labels.revisionStatuses[status],
            value: status,
            description: this.labels.revisionStatusDescriptions[status]
        }));

    /**
     * What a correction corrects. There is no default, as only the user knows: the books can't tell a fixed error from a
     * changed choice. Once a correction is prepared, it is the one the user chose for it.
     */
    // read untracked like the balance sheet, which would drop what the user chose.
    protected readonly revisionStatus: WritableSignal<EBilanzCorrectionStatus | undefined> = linkedSignal<
        string,
        EBilanzCorrectionStatus | undefined
    >({ source: this.preparationKey, computation: () => untracked(() => this.findPreparedRevisionStatus()) });

    /**
     * The figures the user entered, those of the latest preparation at first.
     */
    // read untracked like the balance sheet, which would drop what the user entered.
    protected readonly figures: WritableSignal<EBilanzFigures> = linkedSignal<string, EBilanzFigures>({
        source: this.preparationKey,
        computation: () => untracked(() => this.resolvePreparedFigures())
    });

    /**
     * The step of the inputs of the figures, the minor unit of the currency.
     */
    protected readonly figureStep: Signal<number> = computed(() => 10 ** -BookkeepingAmountUtilities.resolveFractionDigits(this.format()));

    /**
     * The rows whose figures the user enters: each of a position with accounts, the only ones the api takes figures of,
     * with the columns the books don't state, and those entered.
     */
    protected readonly figureRows: Signal<EBilanzFigureRowView[]> = computed(() => {
        const content: EBilanzContentModel | undefined = this.content();
        if (content == undefined) {
            return [];
        }
        const withAccounts: Set<string> = new Set(
            content.positions.filter(position => position.accounts.length).map(position => position.name)
        );
        const figures: EBilanzFigures = this.figures();
        return content.fixedAssets
            .filter(row => withAccounts.has(row.position))
            .map(row => ({
                position: row.position,
                id: EBilanzViewUtilities.getTargetId(this.idPrefix(), 'figures', row.position),
                legend: this.labels.figuresOf(row.label),
                figures: row.values
                    .filter(value => value.amount == undefined || figures[row.position]?.[value.column] != undefined)
                    .map(value => ({
                        column: value.column,
                        label: value.label,
                        name: `${row.position}:${value.column}`,
                        value: figures[row.position]?.[value.column]
                    }))
            }));
    });

    private readonly resolvedInput: Signal<EBilanzPreparationInputModel | undefined> = computed(() => {
        const accountingStandard: EBilanzAccountingStandard | undefined = this.accountingStandard();
        const revisionStatus: EBilanzCorrectionStatus | undefined = this.revisionStatus();
        if (accountingStandard == undefined) {
            return undefined;
        }
        const fractionDigits: number = BookkeepingAmountUtilities.resolveFractionDigits(this.format());
        const fixedAssets: EBilanzFixedAssetInputModel[] = Object.entries(this.figures()).map(([position, columns]) => ({
            position,
            values: Object.entries(columns).map(([column, amount]) => ({
                column,
                amount: BookkeepingAmountUtilities.resolveDecimal(
                    BookkeepingAmountUtilities.resolveMinorUnits(amount, fractionDigits),
                    fractionDigits
                )
            }))
        }));
        const preparation: EBilanzPreparationInputModel = { accountingStandard, fixedAssets };
        if (!this.filed()) {
            return preparation;
        }
        if (revisionStatus != undefined) {
            return { ...preparation, revisionStatus };
        }
        // filed as the details and the books state it, there is nothing to correct, so it isn't asked what a correction
        // corrects
        return EBilanzViewUtilities.isPreparedAs(this.state(), preparation) ? preparation : undefined;
    });

    constructor() {
        // the E-Bilanz previews and prepares what the details hold, which it reads from here
        effect(() => {
            const preparationInput: EBilanzPreparationInputModel | undefined = this.resolvedInput();
            untracked(() => this.preparationInput.set(preparationInput));
        });
    }

    private findPreparedAccountingStandard(): EBilanzAccountingStandard | undefined {
        const accountingStandard: string | undefined = EBilanzViewUtilities.findPreparation(this.state())?.input?.accountingStandard;
        return accountingStandard != undefined && EBilanzViewUtilities.isAccountingStandard(accountingStandard)
            ? accountingStandard
            : undefined;
    }

    // an api before zibri 3.5 proposes none
    private findProposedAccountingStandard(): EBilanzAccountingStandard | undefined {
        const accountingStandard: string | undefined = this.proposal()?.accountingStandard;
        return accountingStandard != undefined && EBilanzViewUtilities.isAccountingStandard(accountingStandard)
            ? accountingStandard
            : undefined;
    }

    // the latest preparation states `original` until the E-Bilanz is filed, which a correction doesn't start from.
    private findPreparedRevisionStatus(): EBilanzCorrectionStatus | undefined {
        const preparation: EBilanzFilingModel | undefined = EBilanzViewUtilities.findPreparation(this.state());
        const revisionStatus: EBilanzRevisionStatus | null | undefined = preparation?.input?.revisionStatus;
        return EBilanzViewUtilities.isCorrectionStatus(revisionStatus) ? revisionStatus : undefined;
    }

    private resolvePreparedFigures(): EBilanzFigures {
        const inputs: EBilanzFixedAssetInputModel[] = EBilanzViewUtilities.findPreparation(this.state())?.input?.fixedAssets ?? [];
        return Object.fromEntries(inputs.map(row => [
            row.position,
            Object.fromEntries(row.values.map(value => [value.column, Number(value.amount)]))
        ]));
    }
}