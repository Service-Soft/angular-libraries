import { inject, Injectable } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAmountUtilities, BookkeepingConfig, BookkeepingContinuity, BookkeepingContinuityUtilities, BookkeepingDayUtilities, BookkeepingPerformanceUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { EntityFile } from '@service-soft/ngx-entity/entity';
import { EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { BookkeepingSettingsModel, ExpenseDataModel, ExpenseModel, ExpenseSupplierModel, OrderConfig, PaginationResult } from 'zibri-contract';

import { ExpenseItemUtilities } from './expense-item.utilities';
import { ExpenseSupplierUtilities } from './expense-supplier.utilities';
import { ExpenseVatReasonUtilities } from './expense-vat-reason.utilities';
import { ExpenseVatUtilities } from './expense-vat.utilities';
import { Expense } from './expense.entity';

/**
 * What the expenses are filtered by: their document number, the name of their supplier and the supplier of the app.
 */
type ExpenseFilter = {
    /**
     * The text the document number contains.
     */
    documentNumber: 'iLike',
    /**
     * The text the name of the supplier contains.
     */
    supplier: {
        /**
         * The text the name contains.
         */
        name: 'iLike'
    },
    /**
     * The supplier of the app.
     */
    supplierId: 'equals'
};

const EXPENSE_FILTER: ExpenseFilter = {
    documentNumber: 'iLike',
    supplier: { name: 'iLike' },
    supplierId: 'equals'
};

/**
 * What the form of every expense takes of the books: their VAT methods and their currency.
 */
type ExpenseBooks = Required<Pick<Expense, 'vatMethods' | 'booksCurrency'>>;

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
 * Reads and writes the expenses of the books of provideBookkeepingConfig for ngx-entity, like for its table and the
 * dialogs of their form, through the BookkeepingService: a page of them, the latest document first, filtered by
 * `documentNumber`, `supplier.name` and `supplierId`. Creating saves a draft, updating changes a draft with everything
 * it states, and deleting deletes one. A receipt the user chose is uploaded first, then named by the expense. Recording
 * a draft and correcting a recorded expense are routes of their own.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class ExpenseService extends EntityService<Expense, ExpenseFilter> {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof Expense = Expense;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.bookkeepingService.resolveExpensesUrl();

    override readonly filter: ExpenseFilter = EXPENSE_FILTER;

    // the api orders them by their document date alone
    override readonly order: false = false;

    private uploadedReceipt: UploadedReceipt | undefined;

    private books: ExpenseBooks | undefined;

    override async resolvePage(
        query: EntityPageQuery<Expense, ExpenseFilter, OrderConfig<Expense>>
    ): Promise<PaginationResult<Expense>> {
        const documentNumber: string | undefined = query.filter?.documentNumber;
        const supplierName: string | undefined = query.filter?.supplier?.name;
        const supplierId: string | undefined = query.filter?.supplierId;
        const [page, books]: [PaginationResult<ExpenseModel>, ExpenseBooks] = await Promise.all([
            this.bookkeepingService.resolveExpenses({
                page: query.page,
                limit: query.limit,
                ...documentNumber == undefined ? {} : { documentNumber },
                ...supplierName == undefined ? {} : { supplierName },
                ...supplierId == undefined ? {} : { supplierId }
            }),
            this.resolveBooks()
        ]);
        return {
            ...page,
            items: page.items.map(expense => Object.assign(
                this.toEntity(expense, books, page.items),
                // on the page of a supplier, its expenses stay its own
                supplierId == undefined ? {} : { isSupplierFixed: true }
            ))
        };
    }

    override async resolveById(id: string): Promise<Expense> {
        return this.toEntity(await this.bookkeepingService.resolveExpense(id), await this.resolveBooks());
    }

    /**
     * Saves a new expense as a draft, for the supplier of the app its supplierId names.
     * @param values - The values of the form.
     * @returns The draft.
     */
    override async create(values: Partial<Expense>): Promise<Expense> {
        const data: ExpenseDataModel = await this.toData(values, undefined);
        return this.toEntity(await this.bookkeepingService.createExpense(
            values.supplierId == undefined ? data : { ...data, supplierId: values.supplierId }
        ), await this.resolveBooks());
    }

    /**
     * Changes a draft with everything it states, also its supplier of the app when the user chose another.
     * @param original - The draft.
     * @param current - The values of the form.
     * @returns The draft changed.
     */
    override async update(original: Expense, current: Partial<Expense>): Promise<Expense> {
        const data: ExpenseDataModel = await this.toData({ ...original, ...current }, original);
        return this.toEntity(
            await this.bookkeepingService.updateExpense(original.id, { ...data, ...this.resolveOtherSupplier(original, current) }),
            await this.resolveBooks()
        );
    }

    override async delete(entity: Expense): Promise<void> {
        await this.bookkeepingService.deleteExpense(entity.id);
    }

    /**
     * Records a draft, which posts it on its document date.
     * @param expense - The draft.
     * @returns The expense recorded.
     */
    async record(expense: Expense): Promise<Expense> {
        return this.toEntity(await this.bookkeepingService.recordExpense(expense.id), await this.resolveBooks());
    }

    /**
     * Corrects a recorded expense by the one that replaces it, which takes the supplier of the app of the expense unless the
     * user chose another.
     * @param expense - The recorded expense.
     * @param values - The values of the form of the correction.
     * @returns The expense recorded in its place.
     */
    async correct(expense: Expense, values: Partial<Expense>): Promise<Expense> {
        return this.toEntity(
            await this.bookkeepingService.correctExpense(
                expense.id,
                { ...await this.toData(values, expense), ...this.resolveOtherSupplier(expense, values) }
            ),
            await this.resolveBooks()
        );
    }

    override getLabel(expense: Partial<Expense>): string {
        return expense.documentNumber ?? '';
    }

    // the expense as the form shows it: its days as the local days the date inputs take, and its receipt as a file.
    // Of a page, the correction of a recorded expense names its document when it is on the page as well.
    private toEntity(model: ExpenseModel, books: ExpenseBooks, page: ExpenseModel[] = []): Expense {
        const correctedBy: string | null | undefined = model.correctedByExpenseId;
        const continuity: BookkeepingContinuity | undefined = BookkeepingContinuityUtilities.findContinuity(model);
        const correction: ExpenseModel | undefined = correctedBy == undefined
            ? undefined
            : page.find(candidate => candidate.id === correctedBy);
        return Object.assign(new Expense(), {
            id: model.id,
            supplier: ExpenseSupplierUtilities.toSupplier(model.supplier),
            documentNumber: model.documentNumber,
            documentDate: BookkeepingDayUtilities.resolveLocalDate(model.documentDate),
            ...model.receivedOn == undefined ? {} : { receivedOn: BookkeepingDayUtilities.resolveLocalDate(model.receivedOn) },
            ...model.dueDate == undefined ? {} : { dueDate: BookkeepingDayUtilities.resolveLocalDate(model.dueDate) },
            ...BookkeepingPerformanceUtilities.resolveLocalPeriod(model),
            ...continuity == undefined ? {} : { continuity },
            accountId: model.accountId,
            ...ExpenseItemUtilities.resolveValues(model),
            // its file without a url, so an image shows no preview, which its route answers only with the headers of the
            // app. A receipt whose file the api doesn't name still shows as the receipt, so that saving the draft keeps it
            receipt: model.receiptId == undefined
                // eslint-disable-next-line unicorn/no-null -- an expense without a receipt has none, as the api states it
                ? null
                : model.receiptFile ?? { name: this.config.labels.expenses.receiptFile, mimeType: '', size: 0 },
            ...model.recordedAt == undefined ? {} : { recordedAt: model.recordedAt },
            currency: model.currency,
            ...model.exchange == undefined ? {} : { exchange: model.exchange },
            // only a rate entered by hand has no day, which a draft and a correction keep
            ...model.exchange == undefined || model.exchange.ratedOn != undefined ? {} : { exchangeRate: Number(model.exchange.rate) },
            ...books,
            ...model.supplierId == undefined ? {} : { supplierId: model.supplierId },
            ...model.receiptId == undefined ? {} : { receiptId: model.receiptId },
            ...model.correctsExpenseId == undefined ? {} : { correctsExpenseId: model.correctsExpenseId },
            ...correctedBy == undefined ? {} : { correctedByExpenseId: correctedBy },
            ...correction == undefined ? {} : { correctedByDocumentNumber: correction.documentNumber }
        });
    }

    // the api keeps the supplier of the app of the expense when nothing names another
    private resolveOtherSupplier(current: Expense, { chosenSupplier }: Partial<Expense>): Pick<ExpenseDataModel, 'supplierId'> {
        return chosenSupplier == undefined || chosenSupplier.id === current.supplierId ? {} : { supplierId: chosenSupplier.id };
    }

    // the settings say it for every expense, so they load once. A load that failed is tried again.
    private async resolveBooks(): Promise<ExpenseBooks> {
        if (this.books == undefined) {
            const { currency, vatMethods }: BookkeepingSettingsModel = await this.bookkeepingService.resolveSettings();
            this.books = { booksCurrency: currency, vatMethods: vatMethods ?? [] };
        }
        return this.books;
    }

    // what the api takes of the values of the form, which only submits with everything required. The receipt the user
    // chose is uploaded first.
    private async toData(values: Partial<Expense>, current: Expense | undefined): Promise<ExpenseDataModel> {
        const { supplier, documentNumber, documentDate, accountId, items, totals } = values;
        if (
            supplier == undefined || documentNumber == undefined || documentDate == undefined
            || accountId == undefined || items == undefined || totals == undefined
        ) {
            throw new Error('An expense needs its supplier, its document number and date, its account and its items.');
        }
        const { booksCurrency }: ExpenseBooks = await this.resolveBooks();
        // a correction has the values of the form alone
        const currency: string = values.currency ?? current?.currency ?? booksCurrency;
        const fractionDigits: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(currency);
        return {
            supplier: this.toSupplier(supplier),
            documentNumber: documentNumber.trim(),
            documentDate: BookkeepingDayUtilities.resolveDay(documentDate),
            // eslint-disable-next-line unicorn/no-null -- the api takes null for an expense without a due date
            dueDate: values.dueDate == undefined ? null : BookkeepingDayUtilities.resolveDay(values.dueDate),
            ...BookkeepingPerformanceUtilities.resolveDays(values),
            // only an api that asks for it takes it
            ...ExpenseVatUtilities.isContinuityAsked(values) ? BookkeepingContinuityUtilities.toModel(values.continuity) : {},
            // only books with a VAT method have it, and an api from before zibri 3.5 doesn't take it
            ...values.vatMethods?.length
                // eslint-disable-next-line unicorn/no-null -- the api takes null for a day that isn't said
                ? { receivedOn: values.receivedOn == undefined ? null : BookkeepingDayUtilities.resolveDay(values.receivedOn) }
                : {},
            totals: ExpenseVatReasonUtilities.toTotals(values, fractionDigits),
            items: items.map(item => ExpenseItemUtilities.toModel(item, fractionDigits)),
            currency,
            // eslint-disable-next-line unicorn/no-null -- the api takes null for a rate that is published
            ...currency === booksCurrency ? {} : { exchangeRate: values.exchangeRate == undefined ? null : String(values.exchangeRate) },
            accountId,
            receiptId: await this.resolveReceiptId(values.receipt, current)
        };
    }

    private toSupplier(supplier: Partial<ExpenseSupplierModel>): ExpenseSupplierModel {
        return {
            name: supplier.name?.trim() ?? '',
            // eslint-disable-next-line unicorn/no-null, typescript/prefer-nullish-coalescing -- the api takes null for a supplier without an address, and an empty one as well
            address: supplier.address?.trim() || null,
            // eslint-disable-next-line unicorn/no-null, typescript/prefer-nullish-coalescing -- the api takes null for a supplier without a VAT ID, and an empty one as well
            vatId: supplier.vatId?.trim() || null,
            ...supplier.countryId == undefined ? {} : { countryId: supplier.countryId }
        };
    }

    // the receipt of the expense while it shows, the one of the file the user chose, or null for none.
    private async resolveReceiptId(receipt: EntityFile | null | undefined, current: Expense | undefined): Promise<string | null> {
        if (receipt == undefined) {
            // eslint-disable-next-line unicorn/no-null -- the api takes null for an expense without a receipt
            return null;
        }
        if (!(receipt instanceof File)) {
            // eslint-disable-next-line unicorn/no-null -- the receipt that shows is only ever the one of the expense
            return current?.receiptId ?? null;
        }
        if (this.uploadedReceipt?.file !== receipt) {
            this.uploadedReceipt = { file: receipt, id: (await this.bookkeepingService.createReceipt(receipt)).id };
        }
        return this.uploadedReceipt.id;
    }
}