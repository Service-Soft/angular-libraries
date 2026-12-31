import { Component, computed, inject, LOCALE_ID, resource, ResourceRef, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFiscalYearsLabels,
    BookkeepingFiscalYearUtilities,
    BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingFiscalYearRequirementsModel, FiscalYearModel, PostingRuleSetModel } from 'zibri-contract';

import { FiscalYearEditDialogData } from './fiscal-year-edit-dialog-data.model';
import { FiscalYearEdit } from './fiscal-year-edit.model';
import { FiscalYearEditService } from './fiscal-year-edit.service';
import { FiscalYearFormService } from './fiscal-year-form.service';

/**
 * Changes an open fiscal year in one form: what it holds for its statements on the first tab and its posting rules on
 * the second, saved together by its button, with what the api requires marked and only the rules that apply to the year
 * shown, as `POST /fiscal-years/:id/requirements` answers them. Its end changes on the first tab while no fiscal year
 * follows it, which asks the api again, like for the consent a change of the fiscal year needs. The problems of the api
 * show at their fields, any other refusal goes to the ErrorHandler; the dialog closes with the fiscal year once everything is saved, or without one when
 * cancelled. Only used by the fiscal years.
 */
@Component({
    selector: 'ngx-fiscal-year-edit-dialog',
    templateUrl: './fiscal-year-edit-dialog.component.html',
    imports: [CalloutComponent, EntityEditorComponent, LoadingDirective],
    // the properties of the form read what the api answered in their injection context
    providers: [FiscalYearFormService, FiscalYearEditService]
})
export class FiscalYearEditDialogComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly formService: FiscalYearFormService = inject(FiscalYearFormService);

    /**
     * Saves the changes.
     */
    protected readonly editService: FiscalYearEditService = inject(FiscalYearEditService);

    /**
     * The fiscal year to change.
     */
    private readonly data: FiscalYearEditDialogData = inject<FiscalYearEditDialogData>(DIALOG_DATA);

    /**
     * The dialog, to close it with the fiscal year saved.
     */
    protected readonly dialogRef: DialogRef<FiscalYearModel> = inject<DialogRef<FiscalYearModel>>(DialogRef);

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The heading, with what the fiscal year is called.
     */
    protected readonly title: string = this.labels.editTitle(
        BookkeepingFiscalYearUtilities.resolveLabel(this.data.fiscalYear, this.config.dateFormat, inject(LOCALE_ID))
    );

    // what the fiscal year needs and what applies to it, which the form reads from the FiscalYearFormService.
    private readonly requirementsOfYear: ResourceRef<BookkeepingFiscalYearRequirementsModel | undefined> = resource({
        loader: async () => {
            const answer: BookkeepingFiscalYearRequirementsModel = await this.bookkeepingService
                .resolveFiscalYearRequirements(this.data.fiscalYear.id);
            this.formService.answer.set(answer);
            return answer;
        }
    });

    // what the fiscal year needs with the end the user chose, like a consent to changing the fiscal year. Apart from the
    // first answer, so that the form stays while the api is asked again, and dropped when another end is chosen meanwhile.
    private readonly requirementsOfEnd: ResourceRef<BookkeepingFiscalYearRequirementsModel | undefined> = resource({
        params: () => {
            const end: Date | undefined = this.formService.end();
            return end == undefined ? undefined : { end: BookkeepingDayUtilities.resolveDay(end) };
        },
        loader: async ({ params, abortSignal }) => {
            const answer: BookkeepingFiscalYearRequirementsModel = await this.bookkeepingService
                .resolveFiscalYearRequirements(this.data.fiscalYear.id, params);
            if (!abortSignal.aborted) {
                this.formService.answer.set(answer);
            }
            return answer;
        }
    });

    /**
     * What the api points out about the fiscal year as the form has it, like that its end changes the fiscal year.
     */
    protected readonly notices: Signal<string[]> = computed(() => this.formService.answer()?.notices ?? []);

    // the rule sets of the fiscal year, of which the form changes the latest, which the FiscalYearEditService saves.
    private readonly ruleSets: ResourceRef<PostingRuleSetModel[] | undefined> = resource({
        loader: async () => {
            const ruleSets: PostingRuleSetModel[] = await this.bookkeepingService.findPostingRuleSets(this.data.fiscalYear.id);
            this.editService.ruleSet.set(ruleSets.at(-1));
            return ruleSets;
        }
    });

    /**
     * Whether what the form needs is loading.
     */
    protected readonly loading: Signal<boolean> = computed(() => this.requirementsOfYear.isLoading() || this.ruleSets.isLoading());

    /**
     * Whether what the fiscal year needs couldn't be loaded: nothing is marked as required, and every rule shows.
     */
    protected readonly requirementsFailed: Signal<boolean> = computed(() => {
        return this.requirementsOfYear.error() != undefined || this.requirementsOfEnd.error() != undefined;
    });

    /**
     * Whether the posting rules or the bank accounts couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.ruleSets.error() != undefined || this.formService.bankAccounts.error() != undefined;
    });

    /**
     * The values of the form, once everything it needs is loaded.
     */
    protected readonly values: Signal<FiscalYearEdit | undefined> = computed(() => {
        return this.ruleSets.hasValue() && !this.requirementsOfYear.isLoading() ? this.editService.resolveValues() : undefined;
    });

    constructor() {
        this.editService.fiscalYear.set(this.data.fiscalYear);
        this.formService.isFollowed.set(this.data.isFollowed);
    }

    /**
     * Closes the dialog with the fiscal year as saved.
     */
    protected close(): void {
        this.dialogRef.close(this.editService.fiscalYear());
    }
}