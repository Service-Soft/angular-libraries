import { booleanAttribute, Component, computed, inject, Injector, input, InputSignal, InputSignalWithTransform, resource, ResourceRef, Signal, TemplateRef, viewChild } from '@angular/core';
import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingExpensesLabels, BookkeepingFixedAssetsLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { FixedAsset, FixedAssetService } from '@service-soft/ngx-bookkeeping/fixed-assets';
import { EntityDialogService } from '@service-soft/ngx-entity/dialog';
import { EntityAction, formAction } from '@service-soft/ngx-entity/entity';
import { EntityBulkAction, EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogData } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { TableCellContext } from '@service-soft/ui/table';
import { BookkeepingAccountModel, BookkeepingAccountType, BookkeepingSettingsModel, ExpenseSupplierModel } from 'zibri-contract';

import { ExpenseSupplierUtilities } from './expense-supplier.utilities';
import { ExpenseItemUtilities } from './expense-item.utilities';
import { ExpenseTaxTotalUtilities } from './expense-tax-total.utilities';
import { Expense } from './expense.entity';
import { ExpenseService } from './expense.service';

/**
 * What the expenses are filtered by apart from the columns.
 */
type ExpensesFixedFilter = {
    /**
     * The id of the supplier of the app whose expenses alone show.
     */
    supplierId?: string
};

/**
 * The expenses of the books of provideBookkeepingConfig, a page at a time, the latest document first:
 * `<ngx-expenses [canManage]="…" />`, an ngx-entity-table of the ExpenseService. The columns of the document number
 * and the supplier filter them, both at once, and each expense downloads its receipt. A recorded expense opens to be
 * read. With `canManage`, like with `bookkeeping.expenses.manage`, a new expense is entered as a draft in a dialog, a
 * draft is changed there, recorded, which posts it, or deleted after a question, and a recorded expense is corrected by
 * the expense that replaces it. With `supplierId`, like on the page of a supplier of the app, only its expenses show,
 * and a new one is saved for it, starting with `supplier`. With `canManageFixedAssets`, like with
 * `bookkeeping.fixed-assets.manage`, a recorded expense on an asset account, like a laptop, is recorded as the fixed
 * asset it bought, which then depreciates.
 */
@Component({
    selector: 'ngx-expenses',
    templateUrl: './expenses.component.html',
    imports: [CalloutComponent, EmptyStateComponent, EntityTableComponent],
    // here rather than in the root, so they read with the BookkeepingService of the config of where it is used.
    providers: [ExpenseService, FixedAssetService],
    host: { class: 'block' }
})
export class ExpensesComponent extends BookkeepingViewDirective {
    private readonly entityDialogService: EntityDialogService = inject(EntityDialogService);

    private readonly injector: Injector = inject(Injector);

    private readonly fixedAssetService: FixedAssetService = inject(FixedAssetService);

    /**
     * Reads and writes the expenses.
     */
    protected readonly service: ExpenseService = inject(ExpenseService);

    /**
     * Whether the user may enter, change, delete, record and correct expenses, like with `bookkeeping.expenses.manage`.
     * The canManageExpenses of provideBookkeepingConfig by default.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManageExpenses, { transform: booleanAttribute });

    /**
     * Whether the user may record a recorded expense on an asset account as a fixed asset, like with
     * `bookkeeping.fixed-assets.manage`. The canManageFixedAssets of provideBookkeepingConfig by default.
     */
    readonly canManageFixedAssets: InputSignalWithTransform<boolean, unknown> = input(
        this.config.canManageFixedAssets,
        { transform: booleanAttribute }
    );

    /**
     * The id of a supplier of the app, like a row of its own supplier table, whose expenses alone show, and which every
     * new expense is saved for. Undefined for the expenses of every supplier.
     */
    readonly supplierId: InputSignal<string | undefined> = input<string>();

    /**
     * The supplier a new expense starts with. With supplierId it is that supplier, whose name, address, VAT ID and
     * country the user only changes where its document states others. Undefined to start empty.
     */
    readonly supplier: InputSignal<ExpenseSupplierModel | undefined> = input<ExpenseSupplierModel>();

    /**
     * The texts of the expenses.
     */
    protected readonly labels: BookkeepingExpensesLabels = this.config.labels.expenses;

    /**
     * How many expenses a page has.
     */
    protected readonly pageSize: number = this.config.pageSize;

    /**
     * The question before a draft is deleted.
     */
    protected readonly deleteQuestion: ConfirmDialogData = this.config.deleteExpenseConfirmDialogData;

    private readonly statusCell: Signal<TemplateRef<TableCellContext<Expense>>> = viewChild.required<
        TemplateRef<TableCellContext<Expense>>
    >('statusCell');

    /**
     * The columns: the day and the number of the document, the supplier, the state, the due date and the total.
     */
    protected readonly columns: Signal<EntityTableColumnInput<Expense>[]> = computed(() => [
        { key: 'documentDate', value: expense => this.formatLocalDay(expense.documentDate) },
        { key: 'supplier', label: this.labels.supplier, value: expense => expense.supplier.name, filter: { key: 'supplier.name' } },
        'documentNumber',
        { key: 'recordedAt', value: expense => this.resolveStatus(expense), cell: this.statusCell() },
        { key: 'dueDate', value: expense => expense.dueDate == undefined ? '' : this.formatLocalDay(expense.dueDate) },
        { key: 'totals', label: this.labels.total, value: expense => this.formatTotal(expense), align: 'end' }
    ]);

    /**
     * Only the expenses of the supplier of the app, if one is given.
     */
    protected readonly fixedFilter: Signal<ExpensesFixedFilter> = computed(() => {
        const supplierId: string | undefined = this.supplierId();
        return supplierId == undefined ? {} : { supplierId };
    });

    /**
     * What a new expense starts with: the supplier of the app it is saved for, the supplier of its document, and the
     * currency of the books once they loaded, which its amounts step by and its total shows in, with their VAT methods.
     */
    protected readonly createValues: Signal<Partial<Expense>> = computed(() => {
        const supplierId: string | undefined = this.supplierId();
        const supplier: ExpenseSupplierModel | undefined = this.supplier();
        const settings: BookkeepingSettingsModel | undefined = this.settings.hasValue() ? this.settings.value() : undefined;
        return {
            ...supplierId == undefined ? {} : { supplierId },
            ...settings == undefined
                ? {}
                : { currency: settings.currency, booksCurrency: settings.currency, vatMethods: settings.vatMethods ?? [] },
            ...supplier == undefined
                ? {}
                : {
                    supplier: ExpenseSupplierUtilities.toSupplier(supplier),
                    ...supplierId == undefined
                        ? {}
                        : { isSupplierFixed: true, chosenSupplier: { id: supplierId, label: supplier.name, supplier } }
                }
        };
    });

    /**
     * Whether the user may change or delete an expense: a draft, with canManage.
     */
    protected readonly canChange: Signal<(expense: Partial<Expense>) => boolean> = computed(() => {
        const canManage: boolean = this.canManage();
        return expense => canManage && expense.recordedAt == undefined;
    });

    /**
     * The heading of the dialog that changes a draft, or shows an expense the user only reads, like a recorded one.
     */
    protected readonly editTitle: Signal<(expense: Expense) => string> = computed(() => {
        const canChange: (expense: Partial<Expense>) => boolean = this.canChange();
        return expense => canChange(expense)
            ? this.labels.editTitle(expense.documentNumber)
            : this.labels.viewTitle(expense.documentNumber);
    });

    /**
     * Downloads the receipt of an expense, which a row without one has disabled.
     */
    private readonly receiptAction: EntityAction<Expense> = {
        label: this.labels.receipt,
        name: expense => this.labels.receiptOf(expense.documentNumber),
        enabled: expense => expense.receiptId != undefined,
        run: async expense => await this.downloadReceipt(expense)
    };

    /**
     * Records a draft after asking, which posts it on its document date. Only while an open fiscal year holds that day,
     * as the api refuses it otherwise.
     */
    private readonly recordAction: EntityAction<Expense> = {
        label: this.labels.record,
        name: expense => this.labels.recordOf(expense.documentNumber),
        shown: expense => expense.recordedAt == undefined,
        enabled: expense => this.isRecordable(expense),
        confirm: {
            title: this.config.recordExpenseConfirmDialogData.title,
            ...this.config.recordExpenseConfirmDialogData.paragraphs == undefined
                ? {}
                : { paragraphs: this.config.recordExpenseConfirmDialogData.paragraphs },
            color: this.config.recordExpenseConfirmDialogData.confirmButtonColor ?? 'primary'
        },
        run: async expense => await this.service.record(expense),
        after: 'reload'
    };

    /**
     * Corrects a recorded expense by the one that replaces it, in the form of an expense that starts with its values.
     * An expense is corrected once.
     */
    private readonly correctAction: EntityAction<Expense> = formAction<Expense, Expense>({
        label: this.labels.correct,
        name: expense => this.labels.correctOf(expense.documentNumber),
        shown: expense => expense.recordedAt != undefined,
        enabled: expense => expense.correctedByExpenseId == undefined,
        form: {
            entity: () => Expense,
            paragraphs: [this.labels.correctText],
            // what is corrected is recorded, the correction isn't yet
            values: expense => ({ ...expense, recordedAt: undefined })
        },
        run: async (expense, correction) => await this.service.correct(expense, correction),
        after: 'reload'
    });

    /**
     * The texts of the fixed assets, of recording an expense as one.
     */
    private readonly fixedAssetsLabels: BookkeepingFixedAssetsLabels = this.config.labels.fixedAssets;

    // the asset accounts, which only an expense on one of is recorded as a fixed asset from. Only loaded with
    // canManageFixedAssets.
    private readonly assetAccountIds: ResourceRef<Set<string> | undefined> = resource({
        params: () => this.canManageFixedAssets() ? true : undefined,
        loader: async () => {
            const accounts: BookkeepingAccountModel[] = await this.bookkeepingService.resolveAccounts();
            return new Set(accounts.filter(account => account.type === BookkeepingAccountType.ASSET).map(account => account.id));
        }
    });

    /**
     * Records a recorded expense on an asset account as the fixed asset it bought, in the form of an asset that starts
     * with what the expense posted. The api refuses it for an expense corrected since.
     */
    private readonly recordFixedAssetAction: EntityAction<Expense> = {
        label: this.fixedAssetsLabels.recordFromExpense,
        name: expense => this.fixedAssetsLabels.recordFromExpenseOf(expense.documentNumber),
        shown: expense => expense.recordedAt != undefined
            && expense.correctedByExpenseId == undefined
            && this.isOnAssetAccount(expense),
        run: async expense => await this.recordFixedAsset(expense)
    };

    /**
     * What can be done with the selected expenses, with canManage: recording the drafts an open fiscal year holds the
     * document date of, and deleting the drafts, each after one question.
     */
    protected readonly bulkActions: Signal<EntityBulkAction<Expense>[]> = computed(() => {
        if (!this.canManage()) {
            return [];
        }
        return [
            {
                label: this.labels.record,
                appliesTo: expense => expense.recordedAt == undefined && this.isRecordable(expense),
                confirm: { title: this.labels.recordSelectedTitle, paragraphs: [this.labels.recordSelectedParagraph] },
                run: async expenses => {
                    for (const expense of expenses) {
                        await this.service.record(expense);
                    }
                }
            },
            {
                label: this.labels.deleteSelected,
                appliesTo: expense => expense.recordedAt == undefined,
                color: 'error',
                confirm: { title: this.labels.deleteSelectedTitle, paragraphs: [this.labels.deleteSelectedParagraph], color: 'error' },
                run: async expenses => {
                    for (const expense of expenses) {
                        await this.service.delete(expense);
                    }
                }
            }
        ];
    });

    /**
     * The actions in the menu of the dialog of an expense: its receipt, with canManage recording a draft or correcting a
     * recorded one, and with canManageFixedAssets recording it as a fixed asset.
     */
    // in the dialog the rows open, not in the rows, which stay narrow
    protected readonly actions: Signal<EntityAction<Expense>[]> = computed(() => [
        this.receiptAction,
        ...this.canManage() ? [this.recordAction, this.correctAction] : [],
        ...this.canManageFixedAssets() ? [this.recordFixedAssetAction] : []
    ]);

    /**
     * Whether the settings couldn't be loaded, whose currency a new expense starts with. The table says when the expenses
     * couldn't be.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.settings.error() != undefined);

    /**
     * Whether an expense is a draft that can't be recorded, as no open fiscal year holds its document date.
     */
    protected readonly cannotBeRecorded: Signal<(expense: Expense) => boolean> = computed(() => {
        // read here, so that the rows follow the fiscal years once they load
        this.getFiscalYears();
        return expense => expense.recordedAt == undefined && !this.hasOpenFiscalYearOf(expense.documentDate);
    });

    // the state of an expense, which names the correction of a recorded one when it is on the page.
    private resolveStatus(expense: Expense): string {
        if (expense.recordedAt == undefined) {
            return this.labels.draft;
        }
        if (expense.correctedByExpenseId != undefined) {
            const correction: string | undefined = expense.correctedByDocumentNumber;
            return correction == undefined ? this.labels.correctedExpense : this.labels.correctedBy(correction);
        }
        return expense.correctsExpenseId == undefined ? this.labels.recorded : this.labels.correction;
    }

    // while the accounts load, no expense is on one.
    private isOnAssetAccount(expense: Partial<Expense>): boolean {
        const ids: Set<string> | undefined = this.assetAccountIds.hasValue() ? this.assetAccountIds.value() : undefined;
        return ExpenseItemUtilities.resolveAccountIds(expense).some(id => ids?.has(id) === true);
    }

    // the form of the asset, which only asks for the useful life on top of what the api proposes from the expense,
    // and the question before it is recorded, as its depreciation is posted on its own.
    private async recordFixedAsset(expense: Expense): Promise<void> {
        const values: Partial<FixedAsset> = await this.fixedAssetService.resolveProposal(expense.id);
        await this.entityDialogService.create(this.fixedAssetService, {
            title: this.fixedAssetsLabels.recordFromExpenseOf(expense.documentNumber),
            // what the expense posted is in the currency of the books, also for one in another
            values: { ...values, ...expense.booksCurrency == undefined ? {} : { currency: expense.booksCurrency } },
            confirm: {
                title: this.fixedAssetsLabels.recordFromExpenseOf(expense.documentNumber),
                paragraphs: [this.fixedAssetsLabels.recordFromExpenseText]
            },
            injector: this.injector
        });
    }

    private async downloadReceipt(expense: Expense): Promise<void> {
        const receiptId: string | undefined = expense.receiptId;
        if (receiptId != undefined) {
            await this.download(async () => await this.bookkeepingService.resolveReceiptFile(receiptId));
        }
    }

    // the form of a draft may still miss its document date.
    private isRecordable(expense: Partial<Expense>): boolean {
        return expense.documentDate != undefined && this.hasOpenFiscalYearOf(expense.documentDate);
    }

    // recording posts on the day of the document, which the api refuses for a day of no fiscal year or a closed one.
    private hasOpenFiscalYearOf(localDay: Date): boolean {
        const day: Date = BookkeepingDayUtilities.resolveDay(localDay);
        return this.getFiscalYears().some(fiscalYear => fiscalYear.closedAt == undefined
            && fiscalYear.start.getTime() <= day.getTime()
            && day.getTime() <= fiscalYear.end.getTime());
    }

    // the days of an expense are the local days the date inputs show, the same day of the books.
    private formatLocalDay(localDay: Date): string {
        return this.formatDay(BookkeepingDayUtilities.resolveDay(localDay));
    }

    // in the currency of the expense, as its document states it, and in minor units, which add up exactly
    private formatTotal(expense: Expense): string {
        const format: Intl.NumberFormat = BookkeepingAmountUtilities.resolveFormat(expense.currency, this.locale);
        const fractionDigits: number = BookkeepingAmountUtilities.resolveFractionDigits(format);
        const total: number = ExpenseTaxTotalUtilities.resolveTotal(expense.totals, fractionDigits);
        return BookkeepingAmountUtilities.format(BookkeepingAmountUtilities.resolveDecimal(total, fractionDigits), format);
    }
}