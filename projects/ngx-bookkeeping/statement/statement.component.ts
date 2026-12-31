import { Component, computed, input, InputSignal, linkedSignal, resource, ResourceRef, Signal, WritableSignal } from '@angular/core';
import { BookkeepingAccountUtilities, BookkeepingFiscalYearUtilities, BookkeepingStatementLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingStatementFormChoiceModel, BookkeepingStatementFormChoicesModel, BookkeepingStatementModel, BookkeepingStatementPositionModel, BookkeepingStatementType, FiscalYearModel } from 'zibri-contract';

import { StatementContentComponent } from './statement-content.component';
import { StatementPositionView } from './statement-position-view.model';
import { StatementView } from './statement-view.model';

// a position with positions below it adds them up, which reads best set apart from them. An account reads as a detail
// of its position.
const WEIGHT_CLASSES: Record<'sum' | 'position' | 'account', string> = {
    sum: 'font-semibold',
    position: 'font-normal',
    account: 'font-normal text-on-surface-variant'
};

/**
 * The statement, the fiscal year and the form it shows.
 */
type StatementParams = {
    /**
     * Which statement.
     */
    type: BookkeepingStatementType,
    /**
     * The id of the fiscal year.
     */
    fiscalYearId: string,
    /**
     * The id of the form.
     */
    form: string
};

/**
 * A balance sheet or an income statement of the books of provideBookkeepingConfig, by its type:
 * `<ngx-statement type="BALANCE_SHEET" />`. It shows the positions of a fiscal year, the one of today at first, in
 * their order, each indented by its depth, with its amount and the one of the fiscal year before, and the result of the
 * year. It says whether the statement is final, as its year is closed, and shows every account with a balance in none
 * of its positions. It shows the form that applies to the fiscal year, and the user chooses another of the forms the
 * api has. The statement downloads as a pdf. The balance sheet and the income statement are this, with their type.
 * With `fixedFiscalYearId`, it shows that fiscal year, without the choice of another.
 */
@Component({
    selector: 'ngx-statement',
    templateUrl: './statement.component.html',
    imports: [
        ButtonComponent,
        EmptyStateComponent,
        InputSelectComponent,
        LoadingDirective,
        StatementContentComponent
    ],
    host: { class: 'block' }
})
export class StatementComponent extends BookkeepingViewDirective {
    /**
     * Which statement it shows.
     */
    readonly type: InputSignal<BookkeepingStatementType> = input.required<BookkeepingStatementType>();

    /**
     * The id of the fiscal year it shows, which the user can't choose another of then, like in the annual statement of
     * that year. Undefined to let the user choose, starting with the one of today.
     */
    readonly fixedFiscalYearId: InputSignal<string | undefined> = input<string>();

    /**
     * The texts of the statements.
     */
    protected readonly labels: BookkeepingStatementLabels = this.config.labels.statements;

    // the fixed fiscal year, or the one the user chose.
    private readonly shownFiscalYearId: Signal<string | undefined> = computed(() => {
        const fixed: string | undefined = this.fixedFiscalYearId();
        return fixed == undefined ? this.fiscalYear()?.id : this.getFiscalYears().find(fiscalYear => fiscalYear.id === fixed)?.id;
    });

    private readonly formChoices: ResourceRef<BookkeepingStatementFormChoicesModel | undefined> = resource({
        params: () => this.shownFiscalYearId(),
        loader: async ({ params }) => await this.bookkeepingService.resolveStatementFormChoices(params)
    });

    // the forms of the statement in the fiscal year that shows, undefined while they load, also for another fiscal year.
    private readonly formChoice: Signal<BookkeepingStatementFormChoiceModel | undefined> = computed(() => {
        const choices: BookkeepingStatementFormChoicesModel | undefined = this.formChoices.hasValue()
            ? this.formChoices.value()
            : undefined;
        if (choices == undefined || choices.fiscalYearId !== this.shownFiscalYearId()) {
            return undefined;
        }
        return this.type() === BookkeepingStatementType.BALANCE_SHEET ? choices.balanceSheet : choices.incomeStatement;
    });

    /**
     * The forms of the statement to choose from, the one that applies to the fiscal year marked.
     */
    protected readonly formOptions: Signal<InputOption<string>[]> = computed(() => {
        const choice: BookkeepingStatementFormChoiceModel | undefined = this.formChoice();
        return (choice?.forms ?? []).map(form => ({
            label: form.id === choice?.applies ? this.labels.applyingForm(form.name) : form.name,
            value: form.id
        }));
    });

    /**
     * Whether there are forms to choose from: a statement with one form has no choice.
     */
    protected readonly hasFormChoice: Signal<boolean> = computed(() => this.formOptions().length > 1);

    /**
     * The id of the form that shows: the one that applies to the fiscal year at first, and again with another fiscal
     * year. Undefined while the forms load.
     */
    protected readonly form: WritableSignal<string | undefined> = linkedSignal(() => this.formChoice()?.applies);

    private readonly params: Signal<StatementParams | undefined> = computed(() => {
        const fiscalYearId: string | undefined = this.shownFiscalYearId();
        const form: string | undefined = this.form();
        return fiscalYearId == undefined || form == undefined ? undefined : { type: this.type(), fiscalYearId, form };
    });

    /**
     * Whether there is a fiscal year and a form to download the statement of.
     */
    protected readonly hasFiscalYear: Signal<boolean> = computed(() => this.params() != undefined);

    private readonly statement: ResourceRef<BookkeepingStatementModel | undefined> = resource({
        params: () => this.params(),
        loader: async ({ params }) => await this.bookkeepingService.resolveStatement(params.type, params.fiscalYearId, params.form)
    });

    /**
     * Whether the statement is loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => {
        return this.statement.isLoading() || this.formChoices.isLoading() || this.settings.isLoading() || this.fiscalYears.isLoading();
    });

    /**
     * Whether the books, the forms or the statement couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.statement, this.formChoices, this.settings, this.fiscalYears].some(loaded => loaded.error() != undefined);
    });

    // what the api refused the forms or the statement with, like a fiscal year missing what its size class needs
    protected override readonly loadingConflict: Signal<string | undefined> = computed(() => {
        return this.findConflictMessage([this.formChoices, this.statement]);
    });

    /**
     * The statement as it shows, undefined until it is loaded.
     */
    protected readonly view: Signal<StatementView | undefined> = computed(() => {
        const statement: BookkeepingStatementModel | undefined = this.statement.hasValue() ? this.statement.value() : undefined;
        const format: Intl.NumberFormat | undefined = this.format();
        if (statement == undefined || format == undefined) {
            return undefined;
        }
        const parentIds: Set<string> = new Set(statement.positions.map(position => position.parentId ?? ''));
        return {
            label: statement.label,
            closed: statement.closed,
            currentLabel: this.resolveColumnLabel(statement.fiscalYearId, statement.end, statement.type),
            previousLabel: statement.previousFiscalYearId == undefined || statement.previousEnd == undefined
                ? undefined
                : this.resolveColumnLabel(statement.previousFiscalYearId, statement.previousEnd, statement.type),
            positions: statement.positions.flatMap(position => this.toPositionViews(position, parentIds.has(position.id), format)),
            unmapped: statement.unmapped.map(account => ({
                label: BookkeepingAccountUtilities.getLabel(account),
                value: this.formatAmount(account.amount, format)
            })),
            result: this.formatAmount(statement.result, format)
        };
    });

    /**
     * Downloads the statement as a pdf, in the form that shows.
     */
    protected async downloadPdf(): Promise<void> {
        const params: StatementParams | undefined = this.params();
        if (params != undefined) {
            const { type, fiscalYearId, form } = params;
            await this.download(async () => await this.bookkeepingService.resolveStatementPdf(type, fiscalYearId, form));
        }
    }

    // a position followed by the accounts reported in it, which show below it while its amount isn't 0
    private toPositionViews(
        position: BookkeepingStatementPositionModel,
        isSum: boolean,
        format: Intl.NumberFormat
    ): StatementPositionView[] {
        return [
            {
                id: position.id,
                parentId: position.parentId,
                label: position.label,
                labelClasses: WEIGHT_CLASSES[isSum ? 'sum' : 'position'],
                amount: this.formatAmount(position.amount, format),
                previousAmount: position.previousAmount == undefined ? '' : this.formatAmount(position.previousAmount, format),
                expanded: Number(position.amount) !== 0
            },
            ...position.accounts.map((account): StatementPositionView => ({
                id: `${position.id}#${account.accountId}`,
                parentId: position.id,
                label: BookkeepingAccountUtilities.getLabel(account),
                labelClasses: WEIGHT_CLASSES.account,
                amount: this.formatAmount(account.amount, format),
                previousAmount: '',
                expanded: false
            }))
        ];
    }

    // a balance sheet states the day it is drawn up on, an income statement the fiscal year it covers.
    private resolveColumnLabel(fiscalYearId: string, end: Date, type: BookkeepingStatementType): string {
        const fiscalYear: FiscalYearModel | undefined = this.getFiscalYears().find(candidate => candidate.id === fiscalYearId);
        return type === BookkeepingStatementType.BALANCE_SHEET || fiscalYear == undefined
            ? this.formatDay(end)
            : BookkeepingFiscalYearUtilities.resolveLabel(fiscalYear, this.config.dateFormat, this.locale);
    }
}