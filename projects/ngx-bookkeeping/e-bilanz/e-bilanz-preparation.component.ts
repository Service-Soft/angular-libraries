import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, InputSignal, linkedSignal, model, ModelSignal, output, OutputEmitterRef, Signal, signal, untracked, WritableSignal } from '@angular/core';
import {
    BOOKKEEPING_CONFIG,
    BookkeepingAmountUtilities,
    BookkeepingCommonLabels,
    E_BILANZ_CONFIG,
    EBilanzConfig,
    EBilanzCorrectionStatus,
    EBilanzPreparationLabels,
    EBilanzService
} from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputCardOption, InputCardsComponent } from '@service-soft/ui/input-cards';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import {
    EBilanzAccountingStandard,
    EBilanzContentModel,
    EBilanzFilingModel,
    EBilanzFindingModel,
    EBilanzFixedAssetInputModel,
    EBilanzPreparationInputModel,
    EBilanzPreviewModel,
    EBilanzRevisionStatus,
    EBilanzStateModel
} from 'zibri-contract';

import { EBilanzFigureRowView } from './e-bilanz-figure-row-view.model';
import { EBilanzFigures } from './e-bilanz-figures.type';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * The step that prepares the E-Bilanz of a fiscal year, in two parts the user takes: the preview with the balance
 * sheet the user chooses, of which there is no default, and the figures of the statement of changes in fixed assets
 * the findings ask for, and then the preparation of exactly what was previewed, once it needs nothing more. The
 * preview emits on `preview`, so the E-Bilanz shows its content and its findings, and the preparation on `prepared`.
 * Once the E-Bilanz is filed, a preparation corrects it, and the user chooses what it corrects as well, which has no
 * default either. Its controls belong to the form of the step, so it has no form of its own. Only used by the
 * E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-preparation',
    templateUrl: './e-bilanz-preparation.component.html',
    imports: [ButtonComponent, CalloutComponent, HeadingComponent, InputCardsComponent, InputNumberComponent, InputSelectComponent],
    host: { class: 'grid gap-3' }
})
export class EBilanzPreparationComponent {
    private readonly config: EBilanzConfig = inject(E_BILANZ_CONFIG);

    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    /**
     * The E-Bilanz of the fiscal year.
     */
    readonly state: InputSignal<EBilanzStateModel> = input.required<EBilanzStateModel>();

    /**
     * The last preview, undefined before the first, which the E-Bilanz shows in place of its latest preparation.
     */
    readonly preview: ModelSignal<EBilanzPreviewModel | undefined> = model<EBilanzPreviewModel>();

    /**
     * Whether the user may prepare the E-Bilanz. A preview needs no more than reading it.
     */
    readonly canPrepare: InputSignal<boolean> = input.required<boolean>();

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
     * Emits the record of the preparation.
     */
    readonly prepared: OutputEmitterRef<EBilanzFilingModel> = output<EBilanzFilingModel>();

    /**
     * The texts of the step.
     */
    protected readonly labels: EBilanzPreparationLabels = this.config.labels.preparation;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = inject(BOOKKEEPING_CONFIG).labels.common;

    /**
     * The id of why the E-Bilanz can't be previewed, which describes the button.
     */
    protected readonly previewReasonId: Signal<string> = computed(() => `${this.idPrefix()}-preview-reason`);

    /**
     * The id of why the E-Bilanz can't be prepared, which describes the button.
     */
    protected readonly prepareReasonId: Signal<string> = computed(() => `${this.idPrefix()}-prepare-reason`);

    /**
     * The balance sheets to choose from.
     */
    protected readonly accountingStandardOptions: InputOption<EBilanzAccountingStandard>[] = EBilanzViewUtilities.getAccountingStandards()
        .map(standard => ({ label: this.config.labels.common.accountingStandards[standard], value: standard }));

    private readonly fiscalYearId: Signal<string> = computed(() => this.state().fiscalYearId);

    // what the inputs start from: what the latest preparation of the fiscal year took
    private readonly preparationKey: Signal<string> = computed(() => `${this.fiscalYearId()} ${this.state().preparationId ?? ''}`);

    /**
     * Which balance sheet the E-Bilanz states. There is no default, as both are legitimate: the user chooses, again for
     * every fiscal year. Once it is prepared, it is the one the user chose for the preparation.
     */
    // the select belongs to the form of the step, whose button that goes on would ask for a balance sheet again after
    // the E-Bilanz was prepared with one. Read untracked: the state loads again after every change, like a mapping,
    // which would drop what the user chose.
    protected readonly accountingStandard: WritableSignal<EBilanzAccountingStandard | undefined> = linkedSignal<
        string,
        EBilanzAccountingStandard | undefined
    >({ source: this.preparationKey, computation: () => untracked(() => this.findPreparedAccountingStandard()) });

    /**
     * Whether the E-Bilanz is filed, so a preparation corrects it and says how.
     */
    protected readonly filed: Signal<boolean> = computed(() => this.state().filed);

    /**
     * How a correction can correct the filed E-Bilanz, each with when it applies.
     */
    protected readonly revisionStatusOptions: InputCardOption<EBilanzCorrectionStatus>[] = EBilanzViewUtilities.getCorrectionStatuses()
        .map(status => ({ label: this.labels.revisionStatuses[status], value: status, description: this.labels.revisionStatusDescriptions[status] }));

    /**
     * What a correction corrects. There is no default, as only the user knows: the books can't tell a fixed error from a
     * changed choice. Once a correction is prepared, it is the one the user chose for it.
     */
    // read untracked like the balance sheet, which would drop what the user chose.
    protected readonly revisionStatus: WritableSignal<EBilanzCorrectionStatus | undefined> = linkedSignal<string, EBilanzCorrectionStatus | undefined>({
        source: this.preparationKey,
        computation: () => untracked(() => this.findPreparedRevisionStatus())
    });

    /**
     * The figures the user entered, those of the latest preparation at first.
     */
    // read untracked like the balance sheet, which would drop what the user entered.
    private readonly figures: WritableSignal<EBilanzFigures> = linkedSignal<string, EBilanzFigures>({
        source: this.preparationKey,
        computation: () => untracked(() => this.resolvePreparedFigures())
    });

    /**
     * The step of the inputs of the figures, the minor unit of the currency.
     */
    protected readonly figureStep: Signal<number> = computed(() => 10 ** -BookkeepingAmountUtilities.resolveFractionDigits(this.format()));

    private readonly content: Signal<EBilanzContentModel | undefined> = computed(() => this.preview()?.content ?? this.state().content ?? undefined);

    private readonly findings: Signal<EBilanzFindingModel[]> = computed(() => this.preview()?.findings ?? this.state().findings);

    /**
     * The rows whose figures the user enters: those a finding asks figures of, and those with figures entered. Each
     * shows the columns the books don't state, and those entered.
     */
    protected readonly figureRows: Signal<EBilanzFigureRowView[]> = computed(() => {
        const content: EBilanzContentModel | undefined = this.content();
        if (content == undefined) {
            return [];
        }
        const named: Set<string> = EBilanzViewUtilities.findFigurePositions(content, this.findings());
        const figures: EBilanzFigures = this.figures();
        return content.fixedAssets
            .filter(row => named.has(row.position) || figures[row.position] != undefined)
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

    /**
     * What a preview and a preparation send now, undefined until the user chose the balance sheet, and for a filed
     * E-Bilanz what the correction corrects, which the api requires then and refuses before.
     */
    private readonly preparationInput: Signal<EBilanzPreparationInputModel | undefined> = computed(() => {
        const accountingStandard: EBilanzAccountingStandard | undefined = this.accountingStandard();
        const revisionStatus: EBilanzCorrectionStatus | undefined = this.revisionStatus();
        if (accountingStandard == undefined || (this.filed() && revisionStatus == undefined)) {
            return undefined;
        }
        const fractionDigits: number = BookkeepingAmountUtilities.resolveFractionDigits(this.format());
        const fixedAssets: EBilanzFixedAssetInputModel[] = Object.entries(this.figures()).map(([position, columns]) => ({
            position,
            values: Object.entries(columns).map(([column, amount]) => ({
                column,
                amount: BookkeepingAmountUtilities.resolveDecimal(BookkeepingAmountUtilities.resolveMinorUnits(amount, fractionDigits), fractionDigits)
            }))
        }));
        return this.filed() ? { accountingStandard, fixedAssets, revisionStatus } : { accountingStandard, fixedAssets };
    });

    // what was previewed, which is exactly what a preparation sends. It starts over with another fiscal year.
    private readonly previewedInput: WritableSignal<string | undefined> = linkedSignal<string, string | undefined>({
        source: this.fiscalYearId,
        computation: () => undefined
    });

    /**
     * Whether a preview or a preparation is being sent.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * Why the E-Bilanz can't be previewed now, or undefined when it can: without a balance sheet, and for a correction
     * without what it corrects, which its content states.
     */
    protected readonly previewReason: Signal<string | undefined> = computed(() => {
        if (this.accountingStandard() == undefined) {
            return this.labels.accountingStandardMissing;
        }
        return this.filed() && this.revisionStatus() == undefined ? this.labels.revisionStatusMissing : undefined;
    });

    /**
     * Whether the button that previews waits: while something is sent, or the E-Bilanz can't be previewed.
     */
    protected readonly previewDisabled: Signal<boolean> = computed(() => this.sending() || this.previewReason() != undefined);

    /**
     * Why the E-Bilanz can't be prepared now, or undefined when it can: without a preview of what the step holds, or
     * while that preview needs something.
     */
    protected readonly prepareReason: Signal<string | undefined> = computed(() => {
        const preview: EBilanzPreviewModel | undefined = this.preview();
        if (preview == undefined || this.previewedInput() == undefined || this.previewedInput() !== JSON.stringify(this.preparationInput())) {
            return this.labels.previewMissing;
        }
        return preview.findings.length ? this.labels.previewHasFindings : undefined;
    });

    /**
     * Whether the button that prepares waits: while something is sent, or the E-Bilanz can't be prepared.
     */
    protected readonly prepareDisabled: Signal<boolean> = computed(() => this.sending() || this.prepareReason() != undefined);

    /**
     * What the view last said about a preview, or an empty string. It starts over with another fiscal year.
     */
    protected readonly announcement: WritableSignal<string> = linkedSignal({ source: this.fiscalYearId, computation: () => '' });

    /**
     * Why the api refused a preview or the preparation, or undefined while it refused none.
     */
    protected readonly error: WritableSignal<string | undefined> = linkedSignal<string, string | undefined>({
        source: this.fiscalYearId,
        computation: () => undefined
    });

    /**
     * Changes a figure the user entered.
     * @param position - The position of its row.
     * @param column - The name of its column.
     * @param value - The figure, or undefined for none.
     */
    protected updateFigure(position: string, column: string, value: number | undefined): void {
        this.figures.update(figures => {
            const others: [string, number][] = Object.entries(figures[position] ?? {}).filter(([key]) => key !== column);
            const columns: [string, number][] = value == undefined ? others : [...others, [column, value]];
            const rows: [string, Record<string, number>][] = Object.entries(figures).filter(([key]) => key !== position);
            // a row without figures is left out, so it only shows while a finding asks for it
            return Object.fromEntries(columns.length ? [...rows, [position, Object.fromEntries(columns)]] : rows);
        });
    }

    /**
     * Previews the E-Bilanz with what the step holds, which the button only does with a balance sheet.
     */
    protected async resolvePreview(): Promise<void> {
        const preparationInput: EBilanzPreparationInputModel | undefined = this.preparationInput();
        if (preparationInput == undefined) {
            return;
        }
        await this.send(async () => {
            const preview: EBilanzPreviewModel = await this.eBilanzService.resolvePreview(this.fiscalYearId(), preparationInput);
            this.preview.set(preview);
            this.previewedInput.set(JSON.stringify(preparationInput));
            this.announcement.set(this.labels.previewed);
        });
    }

    /**
     * Prepares exactly what was previewed, which the button only does once that needs nothing more.
     */
    protected async prepare(): Promise<void> {
        const preparationInput: EBilanzPreparationInputModel | undefined = this.preparationInput();
        if (preparationInput == undefined || this.prepareReason() != undefined) {
            return;
        }
        await this.send(async () => {
            const filing: EBilanzFilingModel = await this.eBilanzService.prepare(this.fiscalYearId(), preparationInput);
            this.prepared.emit(filing);
        });
    }

    private async send(request: () => Promise<void>): Promise<void> {
        this.sending.set(true);
        this.announcement.set('');
        this.error.set(undefined);
        try {
            await request();
        }
        catch (error) {
            // a refusal of the api is the answer, like for an E-Bilanz that still needs something. Anything else is a
            // mistake, which goes on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.sending.set(false);
        }
    }

    private findPreparedAccountingStandard(): EBilanzAccountingStandard | undefined {
        const accountingStandard: string | undefined = EBilanzViewUtilities.findPreparation(this.state())?.input?.accountingStandard;
        return accountingStandard != undefined && EBilanzViewUtilities.isAccountingStandard(accountingStandard) ? accountingStandard : undefined;
    }

    // the latest preparation states `original` until the E-Bilanz is filed, which a correction doesn't start from.
    private findPreparedRevisionStatus(): EBilanzCorrectionStatus | undefined {
        const revisionStatus: EBilanzRevisionStatus | null | undefined = EBilanzViewUtilities.findPreparation(this.state())?.input?.revisionStatus;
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
