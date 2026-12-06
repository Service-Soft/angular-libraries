import { HttpErrorResponse } from '@angular/common/http';
import { booleanAttribute, Component, computed, inject, input, InputSignal, InputSignalWithTransform, linkedSignal, LOCALE_ID, output, OutputEmitterRef, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAmountUtilities, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingExpensesLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputAutocompleteComponent } from '@service-soft/ui/input-autocomplete';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { InputFileComponent, InputFileValue } from '@service-soft/ui/input-file';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingAccountModel, BookkeepingSettingsModel, ExpenseDataModel, ExpenseModel, ExpenseTaxTotalModel } from 'zibri-contract';

import { ExpenseFormTotalView } from './expense-form-total-view.model';
import { ExpenseFormTotal } from './expense-form-total.model';

/**
 * The format of the currency of the books, and the decimals of its minor unit.
 */
type CurrencyFormat = {
    /**
     * Writes amounts in the language of the app with the currency.
     */
    format: Intl.NumberFormat,
    /**
     * The decimals of the minor unit, like 2 for EUR.
     */
    fractionDigits: number
};

/**
 * A receipt uploaded already, so that saving again after the api refused the expense uploads it only once.
 */
type UploadedReceipt = {
    /**
     * The file the user chose.
     */
    file: File,
    /**
     * The id of the receipt the api answered for it.
     */
    id: string
};

/**
 * The types of files a receipt is, which the browser offers to choose from.
 */
const RECEIPT_TYPES: string = 'application/pdf,image/*';

/**
 * Enters an expense of the books of provideBookkeepingConfig as a draft, changes a draft, or corrects a recorded
 * expense: `<ngx-expense-form [expense]="…" [correcting]="…" (saved)="…" (cancelled)="…" />`. The user gives the
 * supplier, the document with its number and days, the account its amounts before tax are posted on, the amounts of
 * each VAT rate and the receipt. The VAT of a rate is net times the rate, rounded to the currency, until the user types
 * the one the document states. The total shows while the user types. Once the api saved it, the form emits the expense;
 * a refusal of the api, like for a correction of an expense corrected already, shows its message.
 */
@Component({
    selector: 'ngx-expense-form',
    templateUrl: './expense-form.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        DataListComponent,
        FormComponent,
        HeadingComponent,
        InputAutocompleteComponent,
        InputDateComponent,
        InputFileComponent,
        InputNumberComponent,
        InputStringComponent,
        InputTextareaComponent,
        LoadingDirective
    ],
    host: { class: 'block' }
})
export class ExpenseFormComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The draft to change, or the recorded expense to correct. Undefined for a new expense.
     */
    readonly expense: InputSignal<ExpenseModel | undefined> = input<ExpenseModel>();

    /**
     * Whether the form corrects the recorded expense, recording the one it states in its place.
     */
    readonly correcting: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The level of the title of the form.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input(this.config.headingLevel);

    /**
     * Emits the expense once the api saved it: the draft, or the expense recorded as the correction.
     */
    readonly saved: OutputEmitterRef<ExpenseModel> = output<ExpenseModel>();

    /**
     * Emits when the user cancels.
     */
    readonly cancelled: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the form.
     */
    protected readonly labels: BookkeepingExpensesLabels = this.config.labels.expenses;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The types of files a receipt is.
     */
    protected readonly receiptTypes: string = RECEIPT_TYPES;

    private readonly settings: ResourceRef<BookkeepingSettingsModel | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveSettings()
    });

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    /**
     * Whether the settings or the accounts are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.settings.isLoading() || this.accounts.isLoading());

    /**
     * Whether the settings or the accounts couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.settings.error() != undefined || this.accounts.error() != undefined;
    });

    /**
     * The title of the form.
     */
    protected readonly title: Signal<string> = computed(() => {
        const expense: ExpenseModel | undefined = this.expense();
        if (expense == undefined) {
            return this.labels.newTitle;
        }
        return this.correcting() ? this.labels.correctTitle(expense.documentNumber) : this.labels.editTitle(expense.documentNumber);
    });

    /**
     * The open accounts to post on, by number, and the one of the expense, also when it was closed since.
     */
    protected readonly accountOptions: Signal<InputOption<string>[]> = computed(() => {
        const accounts: BookkeepingAccountModel[] = this.accounts.hasValue() ? this.accounts.value() ?? [] : [];
        return accounts
            .filter(account => account.closedAt == undefined || account.id === this.expense()?.accountId)
            .map(account => ({ label: `${account.number} ${account.name}`, value: account.id }));
    });

    // the values start with those of the expense, and again whenever another one is given.
    /**
     * The name of the supplier.
     */
    protected readonly supplierName: WritableSignal<string> = linkedSignal(() => this.expense()?.supplier.name ?? '');

    /**
     * The address of the supplier, its lines separated by line breaks.
     */
    protected readonly supplierAddress: WritableSignal<string> = linkedSignal(() => this.expense()?.supplier.address ?? '');

    /**
     * The VAT identification number of the supplier.
     */
    protected readonly vatId: WritableSignal<string> = linkedSignal(() => this.expense()?.supplier.vatId ?? '');

    /**
     * The number of the document.
     */
    protected readonly documentNumber: WritableSignal<string> = linkedSignal(() => this.expense()?.documentNumber ?? '');

    /**
     * The day of the document, in the time zone of the browser as the date input takes it. Today for a new expense.
     */
    protected readonly documentDate: WritableSignal<Date | undefined> = linkedSignal(() => {
        const expense: ExpenseModel | undefined = this.expense();
        return expense == undefined ? new Date() : BookkeepingDayUtilities.resolveLocalDate(expense.documentDate);
    });

    /**
     * The day the expense is due, undefined for none.
     */
    protected readonly dueDate: WritableSignal<Date | undefined> = linkedSignal(() => {
        const dueDate: Date | null | undefined = this.expense()?.dueDate;
        return dueDate == undefined ? undefined : BookkeepingDayUtilities.resolveLocalDate(dueDate);
    });

    /**
     * The id of the account the amounts before tax are posted on.
     */
    protected readonly accountId: WritableSignal<string | undefined> = linkedSignal(() => this.expense()?.accountId);

    /**
     * The receipt: the one the expense names, or the file the user chose instead.
     */
    protected readonly receipt: WritableSignal<InputFileValue[]> = linkedSignal(() => {
        const receiptId: string | null | undefined = this.expense()?.receiptId;
        // its name and type are only known to the receipt itself, so it shows as the receipt, without a preview.
        return receiptId == undefined ? [] : [{ name: this.labels.receiptFile, url: this.bookkeepingService.getReceiptFileUrl(receiptId) }];
    });

    /**
     * The amounts of each VAT rate. The VAT the document states stays as it is.
     */
    private readonly totals: WritableSignal<ExpenseFormTotal[]> = linkedSignal(() => {
        const totals: ExpenseTaxTotalModel[] = this.expense()?.totals ?? [];
        return totals.length
            ? totals.map((total, key) => ({ key, rate: total.rate, net: Number(total.net), tax: Number(total.tax), taxTyped: true }))
            : [{ key: 0, rate: undefined, net: undefined, tax: undefined, taxTyped: false }];
    });

    /**
     * Whether a rate can be removed, which the last one can't.
     */
    protected readonly canRemoveTotal: Signal<boolean> = computed(() => this.totals().length > 1);

    /**
     * The amounts of each VAT rate as the form shows them.
     */
    protected readonly totalViews: Signal<ExpenseFormTotalView[]> = computed(() => this.totals().map((total, index) => ({
        total,
        label: this.labels.totalOf(index + 1),
        removeLabel: this.labels.removeTotalOf(index + 1),
        validateRate: rate => this.validateRate(total.key, rate)
    })));

    private readonly currency: Signal<CurrencyFormat | undefined> = computed(() => {
        const settings: BookkeepingSettingsModel | undefined = this.settings.hasValue() ? this.settings.value() : undefined;
        if (settings == undefined) {
            return undefined;
        }
        const format: Intl.NumberFormat = BookkeepingAmountUtilities.resolveFormat(settings.currency, this.locale);
        return { format, fractionDigits: BookkeepingAmountUtilities.resolveFractionDigits(format) };
    });

    /**
     * The smallest step of the amounts: one minor unit of the currency, like 0.01 for EUR.
     */
    protected readonly step: Signal<number> = computed(() => 1 / (10 ** this.getFractionDigits()));

    /**
     * The total with VAT, as it shows.
     */
    protected readonly summary: Signal<DataListItem[]> = computed(() => {
        const currency: CurrencyFormat | undefined = this.currency();
        if (currency == undefined) {
            return [];
        }
        // in minor units, which add up exactly, unlike the decimals of the inputs.
        const minorUnits: number = this.totals().reduce((sum, total) => {
            return sum + this.toMinorUnits(total.net) + this.toMinorUnits(total.tax);
        }, 0);
        const decimal: string = BookkeepingAmountUtilities.resolveDecimal(minorUnits, currency.fractionDigits);
        return [{ label: this.commonLabels.total, value: BookkeepingAmountUtilities.format(decimal, currency.format) }];
    });

    /**
     * Whether the expense is being sent.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused the expense, its paragraphs one per line, or undefined while it refused none.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    private uploadedReceipt: UploadedReceipt | undefined;

    /**
     * Updates the amounts of a rate as the user types. The VAT follows net and rate until the user types one, and again
     * once they empty it.
     * @param key - The key of the rate.
     * @param change - What changed.
     */
    protected updateTotal(key: number, change: Partial<Pick<ExpenseFormTotal, 'rate' | 'net' | 'tax'>>): void {
        this.totals.update(totals => totals.map(total => {
            if (total.key !== key) {
                return total;
            }
            const changed: ExpenseFormTotal = { ...total, ...change };
            const taxTyped: boolean = 'tax' in change ? change.tax != undefined : total.taxTyped;
            return { ...changed, taxTyped, tax: taxTyped ? changed.tax : this.resolveSuggestedTax(changed) };
        }));
    }

    /**
     * Adds the amounts of another rate.
     */
    protected addTotal(): void {
        this.totals.update(totals => [
            ...totals,
            { key: Math.max(...totals.map(total => total.key)) + 1, rate: undefined, net: undefined, tax: undefined, taxTyped: false }
        ]);
    }

    /**
     * Removes the amounts of a rate.
     * @param key - The key of the rate.
     */
    protected removeTotal(key: number): void {
        this.totals.update(totals => totals.filter(total => total.key !== key));
    }

    /**
     * Saves the expense, which the browser only submits once everything it needs is given: uploads the receipt the user
     * chose first, then enters, changes or corrects the expense.
     */
    protected async save(): Promise<void> {
        const settings: BookkeepingSettingsModel | undefined = this.settings.hasValue() ? this.settings.value() : undefined;
        const documentDate: Date | undefined = this.documentDate();
        const accountId: string | undefined = this.accountId();
        // the form only submits with the day and the account, and once the settings are loaded.
        if (settings == undefined || documentDate == undefined || accountId == undefined) {
            return;
        }
        this.saving.set(true);
        this.error.set(undefined);
        try {
            const dueDate: Date | undefined = this.dueDate();
            const data: ExpenseDataModel = {
                supplier: {
                    name: this.supplierName().trim(),
                    // eslint-disable-next-line unicorn/no-null -- the api takes null for a supplier without an address
                    address: this.supplierAddress().trim() || null,
                    // eslint-disable-next-line unicorn/no-null -- the api takes null for a supplier without a VAT ID
                    vatId: this.vatId().trim() || null
                },
                documentNumber: this.documentNumber().trim(),
                documentDate: BookkeepingDayUtilities.resolveDay(documentDate),
                // eslint-disable-next-line unicorn/no-null -- the api takes null for an expense without a due date
                dueDate: dueDate == undefined ? null : BookkeepingDayUtilities.resolveDay(dueDate),
                totals: this.totals().map(total => this.toTaxTotal(total)),
                currency: settings.currency,
                accountId,
                receiptId: await this.resolveReceiptId()
            };
            this.saved.emit(await this.send(data));
        }
        catch (error) {
            // a refusal of the api is the answer to the expense, like an account the books don't have. Anything else is
            // a mistake, which goes on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.saving.set(false);
        }
    }

    private async send(data: ExpenseDataModel): Promise<ExpenseModel> {
        const expense: ExpenseModel | undefined = this.expense();
        if (expense == undefined) {
            return await this.bookkeepingService.createExpense(data);
        }
        return this.correcting()
            ? await this.bookkeepingService.correctExpense(expense.id, data)
            : await this.bookkeepingService.updateExpense(expense.id, data);
    }

    private async resolveReceiptId(): Promise<string | null> {
        const [receipt] = this.receipt();
        if (receipt == undefined) {
            // eslint-disable-next-line unicorn/no-null -- the api takes null for an expense without a receipt
            return null;
        }
        if (!(receipt instanceof File)) {
            // eslint-disable-next-line unicorn/no-null -- the receipt that shows is only ever the one of the expense
            return this.expense()?.receiptId ?? null;
        }
        if (this.uploadedReceipt?.file !== receipt) {
            this.uploadedReceipt = { file: receipt, id: (await this.bookkeepingService.createReceipt(receipt)).id };
        }
        return this.uploadedReceipt.id;
    }

    private validateRate(key: number, rate: number | undefined): string | undefined {
        if (rate == undefined) {
            return undefined;
        }
        return this.totals().some(total => total.key !== key && total.rate === rate) ? this.labels.rateTwice : undefined;
    }

    // net times the rate, rounded to the minor unit of the currency, as an invoice states it.
    private resolveSuggestedTax(total: ExpenseFormTotal): number | undefined {
        if (total.rate == undefined || total.net == undefined) {
            return undefined;
        }
        const fractionDigits: number = this.getFractionDigits();
        return Math.round(this.toMinorUnits(total.net) * total.rate / 100) / (10 ** fractionDigits);
    }

    // the form only submits rates with a rate, a net and a tax, which the api takes as decimal strings.
    private toTaxTotal(total: ExpenseFormTotal): ExpenseTaxTotalModel {
        const fractionDigits: number = this.getFractionDigits();
        return {
            rate: total.rate ?? 0,
            net: BookkeepingAmountUtilities.resolveDecimal(this.toMinorUnits(total.net), fractionDigits),
            tax: BookkeepingAmountUtilities.resolveDecimal(this.toMinorUnits(total.tax), fractionDigits)
        };
    }

    private toMinorUnits(amount: number = 0): number {
        return BookkeepingAmountUtilities.resolveMinorUnits(amount, this.getFractionDigits());
    }

    private getFractionDigits(): number {
        return this.currency()?.fractionDigits ?? 2;
    }
}