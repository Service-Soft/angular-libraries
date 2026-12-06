import { HttpErrorResponse } from '@angular/common/http';
import { booleanAttribute, Component, computed, effect, inject, input, InputSignalWithTransform, linkedSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingExpensesLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { PaginationComponent } from '@service-soft/ui/pagination';
import { ExpenseModel, ExpenseQueryModel, PaginationResult } from 'zibri-contract';

import { ExpenseDialogData } from './expense-dialog-data.model';
import { ExpenseDialogComponent } from './expense-dialog.component';
import { ExpenseView } from './expense-view.model';
import { ExpenseComponent } from './expense.component';

/**
 * What the expenses load: the query, and how many changes this view made, which load the page again after each.
 */
type ExpensesParams = ExpenseQueryModel & {
    /**
     * How many changes this view made.
     */
    changes: number
};

/**
 * The expenses of the books of provideBookkeepingConfig, a page at a time, the latest document first:
 * `<ngx-expenses [canManage]="…" />`. A search finds them by their document number or the name of their supplier, and
 * each downloads its receipt. With `canManage`, like with `bookkeeping.expenses.manage`, a new expense is entered as a
 * draft in a dialog, a draft is changed there, recorded, which posts it, or deleted after a question, and a recorded
 * expense is corrected by the expense that replaces it. A refusal of the api, like for a day of a closed fiscal year,
 * shows its message.
 */
@Component({
    selector: 'ngx-expenses',
    templateUrl: './expenses.component.html',
    imports: [ButtonComponent, CalloutComponent, ExpenseComponent, InputStringComponent, LoadingDirective, PaginationComponent],
    host: { class: 'block' }
})
export class ExpensesComponent extends BookkeepingViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    /**
     * Whether the user may enter, change, delete, record and correct expenses, like with `bookkeeping.expenses.manage`.
     * The canManageExpenses of provideBookkeepingConfig by default.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManageExpenses, { transform: booleanAttribute });

    /**
     * The texts of the expenses.
     */
    protected readonly labels: BookkeepingExpensesLabels = this.config.labels.expenses;

    /**
     * How many expenses a page has.
     */
    protected readonly pageSize: number = this.config.pageSize;

    /**
     * The text to find in the document number or the name of the supplier.
     */
    protected readonly search: WritableSignal<string> = signal('');

    /**
     * The page that shows, the first again whenever the search changes.
     */
    protected readonly page: WritableSignal<number> = linkedSignal({ source: this.search, computation: () => 1 });

    private readonly changes: WritableSignal<number> = signal(0);

    private readonly expenses: ResourceRef<PaginationResult<ExpenseModel> | undefined> = resource({
        params: (): ExpensesParams => {
            const search: string = this.search().trim();
            return { page: this.page(), limit: this.pageSize, ...search ? { search } : {}, changes: this.changes() };
        },
        loader: async ({ params: { page, limit, search } }) => {
            return await this.bookkeepingService.resolveExpenses({ page, limit, ...search == undefined ? {} : { search } });
        }
    });

    /**
     * Whether the expenses or the settings are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.expenses.isLoading() || this.settings.isLoading());

    /**
     * Whether the expenses or the settings couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.expenses.error() != undefined || this.settings.error() != undefined;
    });

    /**
     * How many expenses match on all pages together.
     */
    protected readonly totalAmount: Signal<number> = computed(() => this.getPage()?.totalAmount ?? 0);

    /**
     * The expenses of the page as they show.
     */
    protected readonly items: Signal<ExpenseView[]> = computed(() => {
        const format: Intl.NumberFormat | undefined = this.format();
        const expenses: ExpenseModel[] = this.getPage()?.items ?? [];
        return format == undefined ? [] : expenses.map(expense => this.toView(expense, expenses, format));
    });

    /**
     * What the view says it did last, like that an expense was recorded.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * Why the api refused the last change, its paragraphs one per line, or undefined while it refused none.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Whether a change is being sent.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    constructor() {
        super();
        // a page left without expenses, like after deleting the last one of the last page, steps back to the last page
        // that has some. The page can't be derived from the expenses, which are loaded for the page.
        effect(() => {
            const page: PaginationResult<ExpenseModel> | undefined = this.getPage();
            if (page != undefined && !page.items.length && this.page() > 1) {
                this.page.set(Math.max(1, Math.ceil(page.totalAmount / this.pageSize)));
            }
        });
    }

    /**
     * Enters a new expense as a draft, in a dialog.
     */
    protected async add(): Promise<void> {
        const saved: ExpenseModel | undefined = await this.openDialog({ expense: undefined, correcting: false });
        if (saved != undefined) {
            this.changed(this.labels.created(saved.documentNumber));
        }
    }

    /**
     * Changes a draft, in a dialog.
     * @param view - The draft.
     */
    protected async edit(view: ExpenseView): Promise<void> {
        const saved: ExpenseModel | undefined = await this.openDialog({ expense: view.expense, correcting: false });
        if (saved != undefined) {
            this.changed(this.labels.updated(saved.documentNumber));
        }
    }

    /**
     * Corrects a recorded expense by the one that replaces it, in a dialog.
     * @param view - The recorded expense.
     */
    protected async correct(view: ExpenseView): Promise<void> {
        const saved: ExpenseModel | undefined = await this.openDialog({ expense: view.expense, correcting: true });
        if (saved != undefined) {
            this.changed(this.labels.corrected(saved.documentNumber));
        }
    }

    /**
     * Records a draft after asking, which posts it.
     * @param view - The draft.
     */
    protected async record(view: ExpenseView): Promise<void> {
        await this.send(this.config.recordExpenseConfirmDialogData, async () => {
            await this.bookkeepingService.recordExpense(view.expense.id);
            this.changed(this.labels.recordedExpense(view.documentNumber));
        });
    }

    /**
     * Deletes a draft after asking.
     * @param view - The draft.
     */
    protected async deleteExpense(view: ExpenseView): Promise<void> {
        await this.send(this.config.deleteExpenseConfirmDialogData, async () => {
            await this.bookkeepingService.deleteExpense(view.expense.id);
            this.changed(this.labels.deleted(view.documentNumber));
        });
    }

    /**
     * Downloads the receipt of an expense.
     * @param view - The expense.
     */
    protected async downloadReceipt(view: ExpenseView): Promise<void> {
        const receiptId: string | undefined = view.receiptId;
        if (receiptId != undefined) {
            await this.download(async () => await this.bookkeepingService.resolveReceiptFile(receiptId));
        }
    }

    private async openDialog(data: ExpenseDialogData): Promise<ExpenseModel | undefined> {
        this.announcement.set('');
        this.error.set(undefined);
        return await this.dialogService.open<ExpenseModel>(ExpenseDialogComponent, data, { size: 'lg' }).closed;
    }

    private async send(question: ConfirmDialogData, request: () => Promise<void>): Promise<void> {
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, question).closed;
        if (confirmed !== true) {
            return;
        }
        this.sending.set(true);
        this.announcement.set('');
        this.error.set(undefined);
        try {
            await request();
        }
        catch (error) {
            // a refusal of the api is the answer, like a day of a closed fiscal year. Anything else is a mistake, which
            // goes on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.sending.set(false);
        }
    }

    // loads the page again, which shows the change.
    private changed(announcement: string): void {
        this.changes.update(changes => changes + 1);
        this.announcement.set(announcement);
    }

    private toView(expense: ExpenseModel, page: ExpenseModel[], format: Intl.NumberFormat): ExpenseView {
        const { documentNumber } = expense;
        const isDraft: boolean = expense.recordedAt == undefined;
        const fractionDigits: number = BookkeepingAmountUtilities.resolveFractionDigits(format);
        // in minor units, which add up exactly.
        const total: number = expense.totals.reduce((sum, { net, tax }) => {
            return sum
                + BookkeepingAmountUtilities.resolveMinorUnits(Number(net), fractionDigits)
                + BookkeepingAmountUtilities.resolveMinorUnits(Number(tax), fractionDigits);
        }, 0);
        return {
            expense,
            documentNumber,
            supplier: expense.supplier.name,
            documentDate: BookkeepingDayUtilities.format(expense.documentDate, this.config.dateFormat, this.locale),
            documentDateIso: BookkeepingDayUtilities.getQueryValue(expense.documentDate),
            dueDate: expense.dueDate == undefined
                ? undefined
                : BookkeepingDayUtilities.format(expense.dueDate, this.config.dateFormat, this.locale),
            total: BookkeepingAmountUtilities.format(BookkeepingAmountUtilities.resolveDecimal(total, fractionDigits), format),
            status: this.resolveStatus(expense, page),
            canChange: isDraft && this.canManage(),
            // an expense is corrected once
            canCorrect: !isDraft && expense.correctedByExpenseId == undefined && this.canManage(),
            receiptId: expense.receiptId ?? undefined,
            receiptLabel: this.labels.receiptOf(documentNumber),
            editLabel: this.labels.editOf(documentNumber),
            recordLabel: this.labels.recordOf(documentNumber),
            deleteLabel: this.labels.deleteOf(documentNumber),
            correctLabel: this.labels.correctOf(documentNumber)
        };
    }

    // the correction of an expense names its document when it is on the page.
    private resolveStatus(expense: ExpenseModel, page: ExpenseModel[]): string {
        if (expense.recordedAt == undefined) {
            return this.labels.draft;
        }
        const correctedBy: string | null | undefined = expense.correctedByExpenseId;
        if (correctedBy != undefined) {
            const correction: ExpenseModel | undefined = page.find(candidate => candidate.id === correctedBy);
            return correction == undefined ? this.labels.correctedExpense : this.labels.correctedBy(correction.documentNumber);
        }
        return expense.correctsExpenseId == undefined ? this.labels.recorded : this.labels.correction;
    }

    private getPage(): PaginationResult<ExpenseModel> | undefined {
        return this.expenses.hasValue() ? this.expenses.value() : undefined;
    }
}