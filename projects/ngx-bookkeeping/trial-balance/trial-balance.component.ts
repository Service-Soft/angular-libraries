import { Component, computed, linkedSignal, resource, ResourceRef, Signal, WritableSignal } from '@angular/core';
import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingFiscalYearUtilities, BookkeepingViewDirective, BookkeepingTrialBalanceLabels } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';
import { BookkeepingTrialBalanceModel, BookkeepingTrialBalanceRowModel, FiscalYearModel } from 'zibri-contract';

import { TrialBalanceRowView } from './trial-balance-row-view.model';
import { TrialBalanceView } from './trial-balance-view.model';

/**
 * The fiscal year and the last day the trial balance shows.
 */
type TrialBalanceParams = {
    /**
     * The id of the fiscal year.
     */
    fiscalYearId: string,
    /**
     * The last day whose entries count, at midnight UTC, or undefined for the end of the fiscal year.
     */
    until: Date | undefined
};

/**
 * The trial balance of the books of provideBookkeepingConfig: `<ngx-trial-balance />`. It shows the sums of the debits
 * and the credits of every account booked on in a fiscal year, the one of today at first, and its balance in the
 * column of its side, up to a day of the year or to its end, with the sums of every column, as the api answers them.
 * It downloads as a pdf.
 */
@Component({
    selector: 'ngx-trial-balance',
    templateUrl: './trial-balance.component.html',
    imports: [ButtonComponent, EmptyStateComponent, InputDateComponent, InputSelectComponent, LoadingDirective, ScrollRegionDirective],
    host: { class: 'block' }
})
export class TrialBalanceComponent extends BookkeepingViewDirective {
    /**
     * The texts of the trial balance.
     */
    protected readonly labels: BookkeepingTrialBalanceLabels = this.config.labels.trialBalance;

    /**
     * The last day whose entries count, in the time zone of the browser, or undefined for the end of the fiscal year.
     * It starts over with another fiscal year.
     */
    protected readonly until: WritableSignal<Date | undefined> = linkedSignal<string | undefined, Date | undefined>({
        source: this.selectedFiscalYearId,
        computation: () => undefined
    });

    private readonly params: Signal<TrialBalanceParams | undefined> = computed(() => {
        const fiscalYearId: string | undefined = this.fiscalYear()?.id;
        const until: Date | undefined = this.until();
        return fiscalYearId == undefined
            ? undefined
            : { fiscalYearId, until: until == undefined ? undefined : BookkeepingDayUtilities.resolveDay(until) };
    });

    /**
     * Whether there is a fiscal year to download the trial balance of.
     */
    protected readonly hasFiscalYear: Signal<boolean> = computed(() => this.params() != undefined);

    private readonly trialBalance: ResourceRef<BookkeepingTrialBalanceModel | undefined> = resource({
        params: () => this.params(),
        loader: async ({ params }) => await this.bookkeepingService.resolveTrialBalance(params.fiscalYearId, params.until)
    });

    /**
     * Whether the trial balance is loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => {
        return this.trialBalance.isLoading() || this.settings.isLoading() || this.fiscalYears.isLoading();
    });

    /**
     * Whether the books or the trial balance couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.trialBalance, this.settings, this.fiscalYears].some(loaded => loaded.error() != undefined);
    });

    /**
     * The trial balance as it shows, undefined until it is loaded.
     */
    protected readonly view: Signal<TrialBalanceView | undefined> = computed(() => {
        const trialBalance: BookkeepingTrialBalanceModel | undefined = this.trialBalance.hasValue() ? this.trialBalance.value() : undefined;
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYear();
        const format: Intl.NumberFormat | undefined = this.format();
        if (trialBalance == undefined || fiscalYear == undefined || format == undefined) {
            return undefined;
        }
        const fiscalYearLabel: string = BookkeepingFiscalYearUtilities.resolveLabel(fiscalYear, this.config.dateFormat, this.locale);
        return {
            label: this.labels.table(fiscalYearLabel, this.formatDay(trialBalance.until)),
            rows: trialBalance.rows.map(row => this.toRowView(row, format)),
            debit: this.formatAmount(trialBalance.debit, format),
            credit: this.formatAmount(trialBalance.credit, format),
            debitBalances: this.formatAmount(trialBalance.debitBalances, format),
            creditBalances: this.formatAmount(trialBalance.creditBalances, format)
        };
    });

    /**
     * Downloads the trial balance as a pdf.
     */
    protected async downloadPdf(): Promise<void> {
        const params: TrialBalanceParams | undefined = this.params();
        if (params != undefined) {
            await this.download(async () => await this.bookkeepingService.resolveTrialBalancePdf(params.fiscalYearId, params.until));
        }
    }

    // the balance is the debits less the credits, so its sign says the column of its side.
    private toRowView(row: BookkeepingTrialBalanceRowModel, format: Intl.NumberFormat): TrialBalanceRowView {
        const isZero: boolean = BookkeepingAmountUtilities.isZero(row.balance);
        const isCredit: boolean = BookkeepingAmountUtilities.isNegative(row.balance);
        return {
            key: row.account.id,
            number: row.account.number,
            name: row.account.name,
            debit: this.formatAmount(row.debit, format),
            credit: this.formatAmount(row.credit, format),
            debitBalance: isZero || isCredit ? '' : this.formatAmount(row.balance, format),
            creditBalance: !isZero && isCredit ? this.formatAmount(BookkeepingAmountUtilities.getAbsolute(row.balance), format) : ''
        };
    }
}