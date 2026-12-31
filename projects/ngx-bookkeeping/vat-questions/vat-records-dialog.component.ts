import { Component, computed, ErrorHandler, inject, linkedSignal, LOCALE_ID, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingAccountUtilities,
    BookkeepingAmountUtilities,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingPerformanceUtilities,
    BookkeepingService,
    BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { JournalEntry, JournalEntryService, JournalEntryVatBooks, JournalEntryVatUtilities } from '@service-soft/ngx-bookkeeping/journal-entry-form';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';
import { BookkeepingAccountModel, ErrorResponseBody, ValidationProblem } from 'zibri-contract';

import { VatRecordsDialogData } from './vat-records-dialog-data.model';
import { VatRecordsLineView } from './vat-records-line-view.model';

// what is posted stays as it is, so the form only asks about the VAT.
const POSTED_KEYS: (keyof JournalEntry)[] = [
    'documentDate',
    'postingDate',
    'performanceStart',
    'performanceEnd',
    'documentReference',
    'text',
    'lines'
];

/**
 * Says what a posted entry means for the VAT, below its lines, which mostly say it already. It closes with true once that
 * is saved. Only used by the open questions.
 */
@Component({
    selector: 'ngx-vat-records-dialog',
    templateUrl: './vat-records-dialog.component.html',
    imports: [ButtonComponent, EntityFormComponent, FormComponent, LoadingDirective, ScrollRegionDirective],
    providers: [JournalEntryService]
})
export class VatRecordsDialogComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly journalEntryService: JournalEntryService = inject(JournalEntryService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly data: VatRecordsDialogData = inject<VatRecordsDialogData>(DIALOG_DATA);

    private readonly format: Intl.NumberFormat = BookkeepingAmountUtilities.resolveFormat(this.data.currency, inject(LOCALE_ID));

    /**
     * The dialog, to close it with true once the answer is saved.
     */
    protected readonly dialogRef: DialogRef<boolean> = inject<DialogRef<boolean>>(DialogRef);

    /**
     * The texts of the VAT.
     */
    protected readonly labels: BookkeepingVatLabels = this.config.labels.vat;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * Why it is asked.
     */
    protected readonly message: string = this.data.message;

    /**
     * What the table of the lines is called for screen readers.
     */
    protected readonly linesLabel: string = this.config.labels.journal.lines(this.data.details.entry.sequence);

    /**
     * The class of the form.
     */
    protected readonly entryClass: typeof JournalEntry = JournalEntry;

    /**
     * What the form leaves out.
     */
    protected readonly omitted: (keyof JournalEntry)[] = POSTED_KEYS;

    /**
     * The problems of the values the api refused.
     */
    protected readonly problems: WritableSignal<ValidationProblem[]> = signal([]);

    /**
     * Whether the answer is being saved.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    private readonly vatBooks: ResourceRef<JournalEntryVatBooks | undefined> = resource({
        loader: async () => await this.journalEntryService.resolveVatBooks()
    });

    /**
     * Whether the accounts or what the books say about the VAT are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.accounts.isLoading() || this.vatBooks.isLoading());

    /**
     * Whether they couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.accounts.error() != undefined || this.vatBooks.error() != undefined;
    });

    /**
     * The lines of the entry.
     */
    protected readonly lines: Signal<VatRecordsLineView[]> = computed(() => {
        const accounts: BookkeepingAccountModel[] = this.accounts.hasValue() ? this.accounts.value() : [];
        const labels: Map<string, string> = new Map(accounts.map(account => [account.id, BookkeepingAccountUtilities.getLabel(account)]));
        return this.data.details.lines.map(line => ({
            id: line.id,
            account: labels.get(line.accountId) ?? '',
            debit: this.formatAmount(line.debit),
            credit: this.formatAmount(line.credit)
        }));
    });

    /**
     * The entry as the form takes it once what the books say about the VAT is loaded, and undefined before.
     */
    protected readonly answer: WritableSignal<Partial<JournalEntry> | undefined> = linkedSignal(() => {
        return this.vatBooks.hasValue() ? this.resolveEntry(this.vatBooks.value()) : undefined;
    });

    /**
     * Takes what the user changed.
     * @param answer - The values of the form.
     */
    protected change(answer: Partial<JournalEntry>): void {
        this.answer.set(answer);
    }

    /**
     * Saves the answer, and closes the dialog. The problems of the values the api refused show at their fields, any other
     * refusal goes to the ErrorHandler.
     */
    protected async save(): Promise<void> {
        this.saving.set(true);
        try {
            await this.bookkeepingService.answerVatQuestion(this.data.details.entry.id, {
                vatRecords: JournalEntryVatUtilities.resolveRecords(this.answer() ?? {})
            });
            this.dialogRef.close(true);
        }
        catch (error) {
            const body: ErrorResponseBody | undefined = ErrorResponseUtilities.findErrorResponseBody(error);
            if (body?.problems == undefined || body.problems.length === 0) {
                // handed on rather than thrown: nothing awaits the submit.
                this.errorHandler.handleError(error);
                return;
            }
            this.problems.set(body.problems);
        }
        finally {
            this.saving.set(false);
        }
    }

    private resolveEntry(vatBooks: JournalEntryVatBooks): Partial<JournalEntry> {
        const { entry, lines } = this.data.details;
        return {
            currency: this.data.currency,
            vatBooks,
            postedOn: entry.postedAt,
            documentDate: BookkeepingDayUtilities.resolveLocalDate(entry.documentDate),
            postingDate: BookkeepingDayUtilities.resolveLocalDate(entry.postingDate),
            ...BookkeepingPerformanceUtilities.resolveLocalPeriod(entry),
            lines: lines.map(({ accountId, debit, credit }) => ({
                accountId,
                ...debit == undefined ? {} : { debit: Number(debit) },
                ...credit == undefined ? {} : { credit: Number(credit) }
            }))
        };
    }

    private formatAmount(amount: string | null | undefined): string {
        return amount == undefined ? '' : BookkeepingAmountUtilities.format(amount, this.format);
    }
}