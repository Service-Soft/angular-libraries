import { Component, computed, linkedSignal, model, ModelSignal, resource, ResourceRef, Signal, WritableSignal } from '@angular/core';
import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingLedgerLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { InputOption } from '@service-soft/ui/input';
import { InputAutocompleteComponent } from '@service-soft/ui/input-autocomplete';
import { InputDateRange, InputDateRangeComponent } from '@service-soft/ui/input-date-range';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingAccountModel, BookkeepingLedgerLineModel, BookkeepingLedgerReportModel, FiscalYearModel } from 'zibri-contract';

import { LedgerBalanceView } from './ledger-balance-view.model';
import { LedgerLineView } from './ledger-line-view.model';
import { LedgerTableComponent } from './ledger-table.component';
import { LedgerView } from './ledger-view.model';

/**
 * The account and the days the ledger shows.
 */
type LedgerParams = {
    /**
     * The id of the account.
     */
    accountId: string,
    /**
     * The first day, at midnight UTC.
     */
    from: Date,
    /**
     * The last day, at midnight UTC.
     */
    until: Date
};

/**
 * The ledger of an account of the books of provideBookkeepingConfig: `<ngx-ledger />`, or `<ngx-ledger accountId="…" />`
 * for an account chosen beforehand. It shows what was booked on the account in a fiscal year, the one of today at first,
 * or in a period of it: the balance before, each line with the balance after it, the sums of both sides and the
 * balance after. Each balance says its side, as the api answers it. The ledger of the period downloads as a pdf.
 */
@Component({
    selector: 'ngx-ledger',
    templateUrl: './ledger.component.html',
    imports: [
        ButtonComponent,
        EmptyStateComponent,
        InputAutocompleteComponent,
        InputDateRangeComponent,
        InputSelectComponent,
        LedgerTableComponent,
        LoadingDirective
    ],
    host: { class: 'block' }
})
export class LedgerComponent extends BookkeepingViewDirective {
    /**
     * The texts of the ledger.
     */
    protected readonly labels: BookkeepingLedgerLabels = this.config.labels.ledger;

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    /**
     * The accounts to choose from, by number.
     */
    protected readonly accountOptions: Signal<InputOption<string>[]> = computed(() => {
        const accounts: BookkeepingAccountModel[] = this.accounts.hasValue() ? this.accounts.value() ?? [] : [];
        return accounts.map(account => ({ label: `${account.number} ${account.name}`, value: account.id }));
    });

    /**
     * The id of the account whose ledger shows, undefined until one is chosen. Bind it with `[(accountId)]` to keep it,
     * like in the url.
     */
    readonly accountId: ModelSignal<string | undefined> = model<string>();

    /**
     * The part of the fiscal year the ledger shows, empty for all of it. It starts over with another fiscal year.
     */
    protected readonly period: WritableSignal<InputDateRange> = linkedSignal({
        source: this.fiscalYearId,
        computation: (): InputDateRange => ({ start: undefined, end: undefined })
    });

    // a period the user is still typing, with only one of its days, shows the whole fiscal year meanwhile.
    private readonly params: Signal<LedgerParams | undefined> = computed(() => {
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYear();
        const accountId: string | undefined = this.accountId();
        if (fiscalYear == undefined || accountId == undefined) {
            return undefined;
        }
        const { start, end } = this.period();
        return start == undefined || end == undefined
            ? { accountId, from: fiscalYear.start, until: fiscalYear.end }
            : { accountId, from: BookkeepingDayUtilities.resolveDay(start), until: BookkeepingDayUtilities.resolveDay(end) };
    });

    /**
     * Whether an account is chosen, whose ledger shows and downloads.
     */
    protected readonly hasAccount: Signal<boolean> = computed(() => this.params() != undefined);

    private readonly ledger: ResourceRef<BookkeepingLedgerReportModel | undefined> = resource({
        params: () => this.params(),
        loader: async ({ params }) => await this.bookkeepingService.resolveLedger(params.accountId, params.from, params.until)
    });

    /**
     * Whether the ledger is loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => {
        return this.ledger.isLoading() || this.settings.isLoading() || this.fiscalYears.isLoading() || this.accounts.isLoading();
    });

    /**
     * Whether the books or the ledger couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.ledger, this.settings, this.fiscalYears, this.accounts].some(loaded => loaded.error() != undefined);
    });

    /**
     * The ledger as it shows, undefined until it is loaded.
     */
    protected readonly view: Signal<LedgerView | undefined> = computed(() => {
        const ledger: BookkeepingLedgerReportModel | undefined = this.ledger.hasValue() ? this.ledger.value() : undefined;
        const format: Intl.NumberFormat | undefined = this.format();
        if (ledger == undefined || format == undefined) {
            return undefined;
        }
        return {
            label: this.labels.table(`${ledger.account.number} ${ledger.account.name}`),
            openingBalance: this.toBalanceView(ledger.openingBalance, format),
            lines: ledger.lines.map(line => this.toLineView(line, format)),
            debit: this.formatAmount(ledger.debit, format),
            credit: this.formatAmount(ledger.credit, format),
            closingBalance: this.toBalanceView(ledger.closingBalance, format)
        };
    });

    /**
     * Downloads the ledger of the period as a pdf.
     */
    protected async downloadPdf(): Promise<void> {
        const params: LedgerParams | undefined = this.params();
        if (params != undefined) {
            const { accountId, from, until } = params;
            await this.download(async () => await this.bookkeepingService.resolveLedgerPdf(accountId, from, until));
        }
    }

    private toLineView(line: BookkeepingLedgerLineModel, format: Intl.NumberFormat): LedgerLineView {
        return {
            key: line.entryId,
            postingDate: this.formatDay(line.postingDate),
            entry: this.commonLabels.entryNumber(line.sequence),
            documentReference: line.documentReference ?? '',
            text: line.text,
            debit: line.debit == undefined ? '' : this.formatAmount(line.debit, format),
            credit: line.credit == undefined ? '' : this.formatAmount(line.credit, format),
            balance: this.toBalanceView(line.balance, format)
        };
    }

    // a balance of the ledger is the debits less the credits, so its sign says its side.
    private toBalanceView(balance: string, format: Intl.NumberFormat): LedgerBalanceView {
        const amount: string = this.formatAmount(BookkeepingAmountUtilities.getAbsolute(balance), format);
        if (BookkeepingAmountUtilities.isZero(balance)) {
            return { amount, side: '', sideLabel: '' };
        }
        return BookkeepingAmountUtilities.isNegative(balance)
            ? { amount, side: this.commonLabels.creditSide, sideLabel: this.commonLabels.credit }
            : { amount, side: this.commonLabels.debitSide, sideLabel: this.commonLabels.debit };
    }
}
