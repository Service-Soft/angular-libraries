import { Component, computed, effect, ErrorHandler, inject, LOCALE_ID, resource, ResourceRef, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAmountUtilities, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingExpensesLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { ExchangeRateModel, ExpenseExchangeModel } from 'zibri-contract';

import { ExpenseExchangeUtilities } from './expense-exchange.utilities';
import { type Expense } from './expense.entity';

/**
 * What the api is asked the rate of.
 */
type ExchangeRateParams = {
    /**
     * The currency of the expense.
     */
    currency: string,
    /**
     * The day whose rate it is converted at.
     */
    day: Date
};

/**
 * What an expense in another currency than the books is converted at, as the api published it, with about what its total then is in
 * the currency of the books. For a currency no rate is published of, it asks for the rate, which is its value. A recorded expense
 * shows what it was posted at. Only used by the form of an expense.
 */
@Component({
    selector: 'ngx-expense-exchange-field',
    templateUrl: './expense-exchange-field.component.html',
    imports: [DataListComponent, InputNumberComponent],
    host: { class: 'flex flex-col gap-4' }
})
export class ExpenseExchangeFieldComponent extends BaseEntityFieldDirective<Expense, number> {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly labels: BookkeepingExpensesLabels = this.config.labels.expenses;

    private readonly currency: Signal<string> = computed(() => this.entity().currency ?? '');

    private readonly booksCurrency: Signal<string> = computed(() => this.entity().booksCurrency ?? '');

    /**
     * The least rate to enter, as nothing converts at 0.
     */
    protected readonly leastRate: number = 0.000001;

    /**
     * What the user is asked for, like 'How much USD is 1 EUR?'.
     */
    protected readonly enteredLabel: Signal<string> = computed(() => this.labels.exchangeRateEntered(this.currency(), this.booksCurrency()));

    /**
     * Why the user is asked for it.
     */
    protected readonly enteredHint: Signal<string> = computed(() => this.labels.exchangeRateEnteredHint(this.currency()));

    private readonly params: Signal<ExchangeRateParams | undefined> = computed(() => {
        const expense: Partial<Expense> = this.entity();
        const day: Date | undefined = ExpenseExchangeUtilities.resolveDay(expense);
        // a recorded one keeps the rate it was posted at
        return day == undefined || expense.recordedAt != undefined || !ExpenseExchangeUtilities.isConverted(expense)
            ? undefined
            : { currency: this.currency(), day };
        // the same request, and no load, with every other change of the form
    }, { equal: (a, b) => a?.currency === b?.currency && a?.day.getTime() === b?.day.getTime() });

    private readonly published: ResourceRef<ExchangeRateModel | undefined> = resource({
        params: () => this.params(),
        loader: async ({ params }) => await this.bookkeepingService.resolveExchangeRate(params.currency, params.day)
    });

    private readonly publishedRate: Signal<ExchangeRateModel | undefined> = computed(() => {
        return this.published.hasValue() ? this.published.value() : undefined;
    });

    /**
     * Whether it asks for the rate, as none is published.
     */
    protected readonly isAsked: Signal<boolean> = computed(() => {
        const published: ExchangeRateModel | undefined = this.publishedRate();
        return !this.readonly() && published != undefined && published.rate == undefined;
    });

    /**
     * The rate with the day it is of, those of the VAT of a recorded expense, and about what the total is in the currency of the books.
     */
    protected readonly items: Signal<DataListItem[]> = computed(() => {
        const expense: Partial<Expense> = this.entity();
        const posted: ExpenseExchangeModel | undefined = expense.recordedAt == undefined ? undefined : expense.exchange;
        const known: Pick<ExpenseExchangeModel, 'ratedOn'> & Pick<ExchangeRateModel, 'rate'> | undefined = posted ?? this.publishedRate();
        const rate: number | undefined = known?.rate == undefined ? this.value() : Number(known.rate);
        if (known == undefined || rate == undefined || rate <= 0) {
            return [];
        }
        return [
            // while the user enters it, the input shows it
            ...this.isAsked() ? [] : [{ label: this.label(), value: this.formatRateOf(rate, known.ratedOn) }],
            ...(posted?.vatRates ?? []).map(vatRate => ({
                label: this.labels.exchangeRateOfVat(BookkeepingDayUtilities.format(vatRate.month, { year: 'numeric', month: 'long' }, this.locale)),
                value: this.formatRate(Number(vatRate.rate))
            })),
            ...this.resolveTotalItem(expense, rate)
        ];
    });

    constructor() {
        super();
        const errorHandler: ErrorHandler = inject(ErrorHandler);
        effect(() => {
            const error: Error | undefined = this.published.error();
            if (error != undefined) {
                errorHandler.handleError(error);
            }
        });
        // the api refuses a rate entered by hand once one is published, like for a draft from before
        effect(() => {
            if (!this.readonly() && this.publishedRate()?.rate != undefined && this.value() != undefined) {
                this.value.set(undefined);
            }
        });
    }

    private resolveTotalItem(expense: Partial<Expense>, rate: number): DataListItem[] {
        const total: number = ExpenseExchangeUtilities.resolveTotal(expense, rate);
        const formatted: string = BookkeepingAmountUtilities.resolveFormat(this.booksCurrency(), this.locale).format(total);
        return total === 0
            ? []
            : [{ label: this.labels.totalConverted(this.booksCurrency()), value: this.labels.totalConvertedAbout(formatted) }];
    }

    private formatRateOf(rate: number, ratedOn: Date | null | undefined): string {
        return ratedOn == undefined
            ? this.labels.exchangeRateByHand(this.formatRate(rate))
            : this.labels.exchangeRateOn(
                this.formatRate(rate),
                BookkeepingDayUtilities.format(ratedOn, this.config.dateFormat, this.locale)
            );
    }

    // like '1 EUR = 1.1698 USD', the way round the rates are published and entered
    private formatRate(rate: number): string {
        const formatted: string = new Intl.NumberFormat(this.locale, { maximumFractionDigits: 10 }).format(rate);
        return `1 ${this.booksCurrency()} = ${formatted} ${this.currency()}`;
    }
}
