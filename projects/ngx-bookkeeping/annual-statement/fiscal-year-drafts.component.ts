import { Component, computed, inject, input, InputSignal, LOCALE_ID, resource, ResourceRef, Signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BOOKKEEPING_CONFIG, BookkeepingAnnualStatementLabels, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingLink, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { LinkComponent } from '@service-soft/ui/link';
import { BookkeepingDraftExpenseModel, BookkeepingDraftInvoiceModel, BookkeepingDraftsModel, FiscalYearModel } from 'zibri-contract';

/**
 * A draft as the check shows it: what it is called, and where it is recorded or issued, if the app says.
 */
type DraftView = {
    // eslint-disable-next-line jsdoc/require-jsdoc
    id: string,
    // eslint-disable-next-line jsdoc/require-jsdoc
    label: string,
    // eslint-disable-next-line jsdoc/require-jsdoc
    link: BookkeepingLink | undefined
};

/**
 * The drafts dated inside a fiscal year, the expenses not recorded and the invoices not issued, which keep it from
 * being closed by an api that refuses that: a check of the first step of the annual statement, for the template of
 * `ngxAnnualStatementChecks`. Nothing for a closed fiscal year. The api needs `fiscalYearDraftsRoute`, from zibri 3.5 on.
 */
@Component({
    selector: 'ngx-fiscal-year-drafts',
    templateUrl: './fiscal-year-drafts.component.html',
    imports: [HeadingComponent, LinkComponent, RouterLink]
})
export class FiscalYearDraftsComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The fiscal year.
     */
    readonly fiscalYear: InputSignal<FiscalYearModel> = input.required<FiscalYearModel>();

    /**
     * The level of the heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input<HeadingLevel>(3);

    /**
     * Where a draft expense is recorded, like the page of its supplier. Just its name without.
     */
    readonly expenseLink: InputSignal<((expense: BookkeepingDraftExpenseModel) => BookkeepingLink | undefined) | undefined>
        = input<(expense: BookkeepingDraftExpenseModel) => BookkeepingLink | undefined>();

    /**
     * Where a draft invoice is issued, like its page. Just its name without.
     */
    readonly invoiceLink: InputSignal<((invoice: BookkeepingDraftInvoiceModel) => BookkeepingLink | undefined) | undefined>
        = input<(invoice: BookkeepingDraftInvoiceModel) => BookkeepingLink | undefined>();

    /**
     * The texts of the annual statement.
     */
    protected readonly labels: BookkeepingAnnualStatementLabels = this.config.labels.annualStatement;

    /**
     * Whether the fiscal year is open, the only one drafts keep from being closed.
     */
    protected readonly isOpen: Signal<boolean> = computed(() => this.fiscalYear().closedAt == undefined);

    private readonly drafts: ResourceRef<BookkeepingDraftsModel | undefined> = resource({
        params: () => this.isOpen() ? this.fiscalYear().id : undefined,
        loader: async ({ params }) => await this.bookkeepingService.findDrafts(params)
    });

    /**
     * The drafts, the expenses first, undefined while they load or couldn't be loaded.
     */
    protected readonly views: Signal<DraftView[] | undefined> = computed(() => {
        if (!this.drafts.hasValue()) {
            return undefined;
        }
        const { expenses, invoices } = this.drafts.value();
        const expenseLink: ((expense: BookkeepingDraftExpenseModel) => BookkeepingLink | undefined) | undefined = this.expenseLink();
        const invoiceLink: ((invoice: BookkeepingDraftInvoiceModel) => BookkeepingLink | undefined) | undefined = this.invoiceLink();
        return [
            ...expenses.map(expense => ({
                id: expense.id,
                label: this.labels.draftExpense(expense.documentNumber, expense.supplier, this.formatDay(expense.documentDate)),
                link: expenseLink?.(expense)
            })),
            ...invoices.map(invoice => ({
                id: invoice.id,
                label: this.labels.draftInvoice(invoice.number, invoice.recipient, this.formatDay(invoice.date)),
                link: invoiceLink?.(invoice)
            }))
        ];
    });

    /**
     * Whether the drafts couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.drafts.error() != undefined);

    private formatDay(day: string): string {
        return BookkeepingDayUtilities.format(new Date(day), this.config.dateFormat, this.locale);
    }
}