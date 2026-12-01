import { Component, computed, input, InputSignal, linkedSignal, resource, ResourceRef, Signal, WritableSignal } from '@angular/core';
import { BookkeepingFiscalYearUtilities, BookkeepingStatementLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingStatementFormChoiceModel, BookkeepingStatementFormChoicesModel, BookkeepingStatementModel, BookkeepingStatementPositionModel, BookkeepingStatementType, FiscalYearModel } from 'zibri-contract';

import { StatementPositionView } from './statement-position-view.model';
import { StatementTableComponent } from './statement-table.component';
import { StatementView } from './statement-view.model';

// the label of a position, indented by its depth below the top. Deeper positions keep the deepest indent.
const DEPTH_CLASSES: string[] = [
    'py-2 pe-3 ps-3 text-start wrap-break-word',
    'py-2 pe-3 ps-7 text-start wrap-break-word',
    'py-2 pe-3 ps-11 text-start wrap-break-word',
    'py-2 pe-3 ps-15 text-start wrap-break-word',
    'py-2 pe-3 ps-19 text-start wrap-break-word',
    'py-2 pe-3 ps-23 text-start wrap-break-word'
];

// a position with positions below it adds them up, which reads best set apart from them. A header cell is bold
// otherwise.
const WEIGHT_CLASSES: Record<'sum' | 'position', string> = { sum: 'font-semibold', position: 'font-normal' };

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
 */
@Component({
    selector: 'ngx-statement',
    templateUrl: './statement.component.html',
    imports: [
        BadgeComponent,
        ButtonComponent,
        CalloutComponent,
        DataListComponent,
        EmptyStateComponent,
        InputSelectComponent,
        LoadingDirective,
        StatementTableComponent
    ],
    host: { class: 'block' }
})
export class StatementComponent extends BookkeepingViewDirective {
    /**
     * Which statement it shows.
     */
    readonly type: InputSignal<BookkeepingStatementType> = input.required<BookkeepingStatementType>();

    /**
     * The texts of the statements.
     */
    protected readonly labels: BookkeepingStatementLabels = this.config.labels.statements;

    private readonly formChoices: ResourceRef<BookkeepingStatementFormChoicesModel | undefined> = resource({
        params: () => this.fiscalYear()?.id,
        loader: async ({ params }) => await this.bookkeepingService.resolveStatementFormChoices(params)
    });

    // the forms of the statement in the fiscal year that shows, undefined while they load, also for another fiscal year.
    private readonly formChoice: Signal<BookkeepingStatementFormChoiceModel | undefined> = computed(() => {
        const choices: BookkeepingStatementFormChoicesModel | undefined = this.formChoices.hasValue()
            ? this.formChoices.value()
            : undefined;
        if (choices == undefined || choices.fiscalYearId !== this.fiscalYear()?.id) {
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
        const fiscalYearId: string | undefined = this.fiscalYear()?.id;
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
            positions: statement.positions.map(position => this.toPositionView(position, parentIds.has(position.id), format)),
            unmapped: statement.unmapped.map(account => ({
                label: `${account.number} ${account.name}`,
                value: this.formatAmount(account.amount, format)
            })),
            result: this.formatAmount(statement.result, format)
        };
    });

    /**
     * The result of the fiscal year, below the statement.
     */
    protected readonly resultItems: Signal<DataListItem[]> = computed(() => {
        const view: StatementView | undefined = this.view();
        return view == undefined ? [] : [{ label: this.labels.result, value: view.result }];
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

    private toPositionView(position: BookkeepingStatementPositionModel, isSum: boolean, format: Intl.NumberFormat): StatementPositionView {
        const depthClasses: string = DEPTH_CLASSES[Math.min(position.depth, DEPTH_CLASSES.length - 1)] ?? '';
        return {
            id: position.id,
            label: position.label,
            labelClasses: `${depthClasses} ${WEIGHT_CLASSES[isSum ? 'sum' : 'position']}`,
            amount: this.formatAmount(position.amount, format),
            previousAmount: position.previousAmount == undefined ? '' : this.formatAmount(position.previousAmount, format)
        };
    }

    // a balance sheet states the day it is drawn up on, an income statement the fiscal year it covers.
    private resolveColumnLabel(fiscalYearId: string, end: Date, type: BookkeepingStatementType): string {
        const fiscalYear: FiscalYearModel | undefined = this.getFiscalYears().find(candidate => candidate.id === fiscalYearId);
        return type === BookkeepingStatementType.BALANCE_SHEET || fiscalYear == undefined
            ? this.formatDay(end)
            : BookkeepingFiscalYearUtilities.resolveLabel(fiscalYear, this.config.dateFormat, this.locale);
    }
}