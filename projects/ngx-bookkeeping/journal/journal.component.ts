import { booleanAttribute, Component, computed, inject, Injector, input, InputSignalWithTransform, linkedSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BookkeepingAccountUtilities, BookkeepingDayUtilities, BookkeepingEntryFormLabels, BookkeepingJournalLabels, BookkeepingPosting, BookkeepingSourceDocument, BookkeepingSourceDocumentService, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import type { JournalEntry, JournalEntryService } from '@service-soft/ngx-bookkeeping/journal-entry-form';
import { EntityActionService } from '@service-soft/ngx-entity/action';
import { EntityDialogService } from '@service-soft/ngx-entity/dialog';
import { EntityActionWithForm, formAction } from '@service-soft/ngx-entity/entity';
import { ButtonComponent } from '@service-soft/ui/button';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { InputOption } from '@service-soft/ui/input';
import { InputDateRange, InputDateRangeComponent } from '@service-soft/ui/input-date-range';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { ListComponent, ListItemComponent } from '@service-soft/ui/list';
import { LoadingDirective } from '@service-soft/ui/loading';
import { PaginationComponent } from '@service-soft/ui/pagination';
import { BookkeepingAccountModel, BookkeepingSettingsModel, FiscalYearModel, JournalEntryDetailsModel, JournalEntryLineModel, JournalEntryPageModel, JournalEntryQueryModel, JournalEntryReceiptModel, VatCase, VatUnchargedKindModel } from 'zibri-contract';

import type { JournalEntryReversal } from './journal-entry-reversal.entity';
import { JournalEntryView } from './journal-entry-view.model';
import { JournalEntryComponent } from './journal-entry.component';
import { JournalLineView } from './journal-line-view.model';
import { JournalReceiptView } from './journal-receipt-view.model';

/**
 * The first and the last day the journal shows, at midnight UTC.
 */
type JournalRange = {
    /**
     * The first day.
     */
    from: Date,
    /**
     * The last day.
     */
    until: Date
};

/**
 * What the journal loads its entries for: the page and the filters, and the last posting of the app, after which it
 * loads again.
 */
type JournalParams = JournalEntryQueryModel & {
    /**
     * What the app posted last, undefined before the first.
     */
    lastPosting: BookkeepingPosting | undefined
};

/**
 * The journal of the books of provideBookkeepingConfig: `<ngx-journal />`. It shows the entries of a period, at first
 * the fiscal year of today, or the calendar year of today while no fiscal year holds it, with their lines, the latest
 * first by posting day and number, a page at a time as the api answers it, and filters them by the period, every entry while it is
 * empty, and by an account they book on, with the debits and the credits of every entry that matches. With `canPost`,
 * a button opens the form that posts an entry in a dialog, also while the books have no fiscal year, as the api decides
 * whether an entry can be posted, and an entry is reversed after the user chose the day and the reason of the reversal;
 * the journal then shows the new entry. An entry offers the document of what posted it for download, like the receipt
 * of an expense, as the BookkeepingSourceDocumentService resolves it. While the api keeps them, each entry lists its
 * receipts, which download, and
 * with `canPost` a receipt is added to an entry and removed again, unless its fiscal year was closed with it. An entry of
 * goods sold abroad asks for the proof of their delivery. The journal of the period
 * downloads as a pdf.
 */
@Component({
    selector: 'ngx-journal',
    templateUrl: './journal.component.html',
    imports: [
        ButtonComponent,
        DataListComponent,
        InputSelectComponent,
        InputDateRangeComponent,
        JournalEntryComponent,
        ListComponent,
        ListItemComponent,
        LoadingDirective,
        PaginationComponent
    ],
    // the form of a reversal is a dialog of the journal
    providers: [EntityActionService],
    host: { class: 'block' }
})
export class JournalComponent extends BookkeepingViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly entityDialogService: EntityDialogService = inject(EntityDialogService);

    private readonly actionService: EntityActionService = inject(EntityActionService);

    private readonly injector: Injector = inject(Injector);

    private readonly sourceDocumentService: BookkeepingSourceDocumentService = inject(BookkeepingSourceDocumentService);

    /**
     * Whether the user may post and reverse entries, like with `bookkeeping.post`: a button opens the form that posts
     * one in a dialog, and each entry has a button that reverses it. The canPostEntries of provideBookkeepingConfig by
     * default.
     */
    readonly canPost: InputSignalWithTransform<boolean, unknown> = input(this.config.canPostEntries, { transform: booleanAttribute });

    /**
     * The texts of the journal.
     */
    protected readonly labels: BookkeepingJournalLabels = this.config.labels.journal;

    /**
     * The texts of the form that posts an entry, whose title the button that opens it has.
     */
    protected readonly entryFormLabels: BookkeepingEntryFormLabels = this.config.labels.entryForm;

    /**
     * How many entries a page has.
     */
    protected readonly pageSize: number = this.config.pageSize;

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    // the period the journal shows at first, in the time zone of the browser as the date inputs hold it: the fiscal year
    // of today, else the calendar year of today, also when the fiscal years couldn't be loaded. Undefined while they
    // load, so the entries don't load for the calendar year first and for the fiscal year right after.
    private readonly initialPeriod: Signal<InputDateRange | undefined> = computed(() => {
        if (!this.fiscalYears.hasValue() && this.fiscalYears.error() == undefined) {
            return undefined;
        }
        const today: Date = BookkeepingDayUtilities.resolveToday();
        const holding: FiscalYearModel | undefined = this.getFiscalYears()
            .find(fiscalYear => fiscalYear.start.getTime() <= today.getTime() && today.getTime() <= fiscalYear.end.getTime());
        if (holding == undefined) {
            const year: number = today.getUTCFullYear();
            return { start: new Date(year, 0, 1), end: new Date(year, 11, 31) };
        }
        const { start, end } = holding;
        return { start: BookkeepingDayUtilities.resolveLocalDate(start), end: BookkeepingDayUtilities.resolveLocalDate(end) };
    });

    /**
     * The period whose entries show, empty for every entry. It starts with the fiscal year of today, or the calendar
     * year of today while no fiscal year holds it.
     */
    protected readonly period: WritableSignal<InputDateRange> = linkedSignal({
        source: this.initialPeriod,
        computation: (initial): InputDateRange => initial ?? { start: undefined, end: undefined }
    });

    /**
     * The id of the account whose entries show, undefined for every account.
     */
    protected readonly accountId: WritableSignal<string | undefined> = signal(undefined);

    /**
     * The accounts to filter by, by number.
     */
    protected readonly accountOptions: Signal<InputOption<string>[]> = computed(() => {
        return this.getAccounts().map(account => ({ label: this.getAccountName(account), value: account.id }));
    });

    // the days of the period the api filters by, each left out while it is empty: an empty period shows every entry,
    // and one with only its start every entry from that day on.
    private readonly bounds: Signal<Partial<JournalRange>> = computed(() => {
        const { start, end } = this.period();
        return {
            ...start == undefined ? {} : { from: BookkeepingDayUtilities.resolveDay(start) },
            ...end == undefined ? {} : { until: BookkeepingDayUtilities.resolveDay(end) }
        };
    });

    // the period with both of its days, which the pdf of the journal needs, undefined while one is empty.
    private readonly range: Signal<JournalRange | undefined> = computed(() => {
        const { from, until } = this.bounds();
        return from == undefined || until == undefined ? undefined : { from, until };
    });

    /**
     * Whether there is a period to download the journal of.
     */
    protected readonly hasRange: Signal<boolean> = computed(() => this.range() != undefined);

    /**
     * The page that shows. It starts over when a filter changes.
     */
    protected readonly page: WritableSignal<number> = linkedSignal({
        source: () => [this.bounds(), this.accountId()],
        computation: () => 1
    });

    private readonly journal: ResourceRef<JournalEntryPageModel | undefined> = resource({
        params: (): JournalParams | undefined => {
            // the first period depends on the fiscal years, which load first
            if (this.initialPeriod() == undefined) {
                return undefined;
            }
            const accountId: string | undefined = this.accountId();
            return {
                page: this.page(),
                limit: this.pageSize,
                ...this.bounds(),
                ...accountId == undefined ? {} : { accountId },
                // the latest first, as what was just posted is what the user looks for. The pdf keeps the order of
                // the days, as a journal is read
                order: 'DESC',
                lastPosting: this.bookkeepingService.lastPosting()
            };
        },
        loader: async ({ params }) => await this.bookkeepingService.resolveEntries(params)
    });

    /**
     * Whether the journal is loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => {
        return this.journal.isLoading() || this.settings.isLoading() || this.fiscalYears.isLoading() || this.accounts.isLoading();
    });

    /**
     * Whether the books or the journal couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.journal, this.settings, this.fiscalYears, this.accounts].some(loaded => loaded.error() != undefined);
    });

    /**
     * What the journal last said about a reversal, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly entryPage: Signal<JournalEntryPageModel | undefined> = computed(() => {
        return this.journal.hasValue() ? this.journal.value() : undefined;
    });

    // the entries of the page, which the api filtered by the account and the days.
    private readonly entries: Signal<JournalEntryDetailsModel[]> = computed(() => this.entryPage()?.items ?? []);

    // the documents of what posted the entries of the page, loaded after the page, which shows without them meanwhile
    private readonly sourceDocuments: ResourceRef<Map<string, BookkeepingSourceDocument> | undefined> = resource({
        params: () => this.entries().map(details => details.entry),
        loader: async ({ params }) => await this.sourceDocumentService.resolveDocuments(params)
    });

    // what is sold without VAT, which says whose delivery needs a proof. Asked only for a page with such an entry whose
    // receipts the user can change
    private readonly unchargedKinds: ResourceRef<VatUnchargedKindModel[] | undefined> = resource({
        params: () => this.canPost() && this.entries().some(({ receipts, vatRecords }) => {
            return receipts != undefined && vatRecords?.some(record => record.case === VatCase.UNCHARGED);
        })
            ? true
            : undefined,
        loader: async () => await this.bookkeepingService.findVatUnchargedKinds()
    });

    /**
     * How many entries match the filters on all pages together.
     */
    protected readonly totalAmount: Signal<number> = computed(() => this.entryPage()?.totalAmount ?? 0);

    private readonly accountNames: Signal<Map<string, string>> = computed(() => {
        return new Map(this.getAccounts().map(account => [account.id, this.getAccountName(account)]));
    });

    /**
     * The entries of the page.
     */
    protected readonly items: Signal<JournalEntryView[]> = computed(() => {
        const format: Intl.NumberFormat | undefined = this.format();
        return format == undefined ? [] : this.entries().map(details => this.toView(details, format));
    });

    /**
     * The debits and the credits of every entry that matches the filters, as the api adds them up, of the lines on the
     * account of the filter when there is one. None while no entry matches.
     */
    protected readonly totals: Signal<DataListItem[]> = computed(() => {
        const format: Intl.NumberFormat | undefined = this.format();
        const page: JournalEntryPageModel | undefined = this.entryPage();
        if (format == undefined || !page?.items.length) {
            return [];
        }
        return [
            { label: this.labels.totalDebit, value: this.formatAmount(page.debit, format) },
            { label: this.labels.totalCredit, value: this.formatAmount(page.credit, format) }
        ];
    });

    /**
     * Reverses an entry, after the user chose the day and the reason in a dialog, and says so once it is posted.
     * @param entry - The entry.
     */
    protected async reverse(entry: JournalEntryView): Promise<void> {
        const reverseEntry: EntityActionWithForm<JournalEntryView> = formAction<JournalEntryView, JournalEntryReversal>({
            label: this.labels.confirmReversal,
            form: {
                // loaded once the user chose to reverse an entry
                entity: async () => (await import('./journal-entry-reversal.entity')).JournalEntryReversal,
                title: this.labels.reversalTitle(entry.sequence),
                paragraphs: [this.labels.reversalText],
                color: 'error'
            },
            run: async (reversed, reversal) => {
                const posted: JournalEntryDetailsModel = await this.bookkeepingService.reverseEntry(reversed.id, {
                    postingDate: BookkeepingDayUtilities.resolveDay(reversal.postingDate ?? new Date()),
                    text: reversal.text?.trim() ?? ''
                });
                // the journal loads again with the lastPosting of the service, and shows the reversal.
                this.announcement.set(this.labels.reversed(reversed.sequence, posted.entry.sequence));
            }
        });
        await this.actionService.run(reverseEntry, entry);
    }

    /**
     * Uploads a receipt of an entry, and shows it once it is kept.
     * @param entry - The entry.
     * @param file - The receipt.
     */
    protected async addReceipt(entry: JournalEntryView, file: File): Promise<void> {
        await this.changeReceipts(
            async () => await this.bookkeepingService.createEntryReceipt(entry.id, file),
            this.labels.receiptAdded(entry.sequence)
        );
    }

    /**
     * Uploads the proof that the goods of an entry arrived or left, and shows it once it is kept.
     * @param entry - The entry.
     * @param file - The proof.
     */
    protected async addDeliveryProof(entry: JournalEntryView, file: File): Promise<void> {
        await this.changeReceipts(
            async () => await this.bookkeepingService.createEntryReceipt(entry.id, file, true),
            this.labels.deliveryProofAdded(entry.sequence)
        );
    }

    /**
     * Says that a receipt proves that the goods of an entry arrived or left, or that it doesn't for one that did.
     * @param entry - The entry.
     * @param receipt - The receipt.
     */
    protected async changeDeliveryProof(entry: JournalEntryView, receipt: JournalReceiptView): Promise<void> {
        const isDeliveryProof: boolean = !receipt.isDeliveryProof;
        await this.changeReceipts(
            async () => await this.bookkeepingService.linkEntryReceipt(entry.id, receipt.id, { isDeliveryProof }),
            isDeliveryProof ? this.labels.deliveryProofMarked(receipt.name) : this.labels.deliveryProofUnmarked(receipt.name)
        );
    }

    /**
     * Removes a receipt from an entry, after the user confirmed it. The receipt stays archived.
     * @param entry - The entry.
     * @param receipt - The receipt.
     */
    protected async removeReceipt(entry: JournalEntryView, receipt: JournalReceiptView): Promise<void> {
        this.announcement.set('');
        const removed: boolean = await this.dialogService.confirm(ConfirmDialogComponent, {
            ...this.config.removeEntryReceiptConfirmDialogData,
            run: async () => await this.bookkeepingService.removeEntryReceipt(entry.id, receipt.id)
        });
        if (removed) {
            this.journal.reload();
            this.announcement.set(this.labels.receiptRemoved(entry.sequence));
        }
    }

    /**
     * Downloads a receipt of an entry.
     * @param receipt - The receipt.
     */
    protected async downloadReceipt(receipt: JournalReceiptView): Promise<void> {
        await this.download(async () => await this.bookkeepingService.resolveBookkeepingReceiptFile(receipt.id, receipt.name));
    }

    /**
     * Downloads the document of what posted an entry.
     * @param document - The document.
     */
    protected async downloadSourceDocument(document: BookkeepingSourceDocument): Promise<void> {
        await this.download(async () => await this.bookkeepingService.resolveSourceDocumentFile(document));
    }

    /**
     * Opens the form that posts an entry in a dialog, whose code loads only then, and says once the entry is posted.
     */
    protected async openEntryForm(): Promise<void> {
        const { JournalEntryService: entryServiceClass } = await import('@service-soft/ngx-bookkeeping/journal-entry-form');
        const question: ConfirmDialogData = this.config.postEntryConfirmDialogData;
        // created here rather than provided, so its code loads only now, below this view, whose BookkeepingService it uses
        const injector: Injector = Injector.create({ providers: [entryServiceClass], parent: this.injector });
        const entryService: JournalEntryService = injector.get(entryServiceClass);
        const settings: BookkeepingSettingsModel | undefined = this.settings.hasValue() ? this.settings.value() : undefined;
        const posted: JournalEntry | undefined = await this.entityDialogService.create(entryService, {
            title: this.entryFormLabels.title,
            saveLabel: this.entryFormLabels.post,
            injector,
            // a posted entry is only reversed afterwards. Its button is the one that posts.
            confirm: {
                title: question.title,
                ...question.paragraphs == undefined ? {} : { paragraphs: question.paragraphs },
                color: question.confirmButtonColor ?? 'primary'
            },
            // the amounts are in the currency of the books, whose VAT method says whether the form asks about the VAT
            values: { currency: settings?.currency, vatBooks: await entryService.resolveVatBooks(settings) }
        });
        if (posted != undefined) {
            // the journal loads again with the lastPosting of the service, and shows the entry.
            this.announcement.set(this.entryFormLabels.posted(posted.sequence));
        }
    }

    /**
     * Downloads the journal of the period as a pdf.
     */
    protected async downloadPdf(): Promise<void> {
        const range: JournalRange | undefined = this.range();
        if (range != undefined) {
            await this.download(async () => await this.bookkeepingService.resolveJournalPdf(range.from, range.until));
        }
    }

    // changes the receipts of an entry, then loads the journal again and says what was done.
    private async changeReceipts(change: () => Promise<JournalEntryDetailsModel>, done: string): Promise<void> {
        this.announcement.set('');
        try {
            await change();
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the event of the picker or the button.
            this.errorHandler.handleError(error);
            return;
        }
        this.journal.reload();
        this.announcement.set(done);
    }

    private toView(details: JournalEntryDetailsModel, format: Intl.NumberFormat): JournalEntryView {
        const { entry, lines, reversedByEntryId } = details;
        // the api names the reversal of an entry, wherever it is. Its number, and that of the entry a reversal
        // reverses, are only known for an entry on the page, the others only say that they are one.
        const reversed: JournalEntryDetailsModel | undefined = this.entries()
            .find(candidate => candidate.entry.id === entry.reversesEntryId);
        const reversedBy: JournalEntryDetailsModel | undefined = this.entries()
            .find(candidate => candidate.entry.id === reversedByEntryId);
        const isReversal: boolean = entry.reversesEntryId != undefined;
        const isReversed: boolean = reversedByEntryId != undefined;
        const sourceDocument: BookkeepingSourceDocument | undefined = this.sourceDocuments.hasValue()
            ? this.sourceDocuments.value().get(entry.id)
            : undefined;
        const receipts: JournalReceiptView[] | undefined = details.receipts?.map(receipt => this.toReceiptView(receipt, details));
        const canAddReceipts: boolean = receipts != undefined && this.canPost();
        return {
            id: entry.id,
            sequence: entry.sequence,
            title: this.commonLabels.entryNumber(entry.sequence),
            text: entry.text,
            postingDate: this.formatDay(entry.postingDate),
            postingDateIso: BookkeepingDayUtilities.getQueryValue(entry.postingDate),
            documentDate: this.formatDay(entry.documentDate),
            documentReference: entry.documentReference ?? undefined,
            badges: [
                this.resolveReversalLabel(isReversal, reversed),
                this.resolveReversedByLabel(isReversed, reversedBy)
            ].flatMap(badge => badge ?? []),
            canReverse: this.canPost() && !isReversal && !isReversed,
            reverseLabel: this.labels.reverseEntry(entry.sequence),
            linesLabel: this.labels.lines(entry.sequence),
            lines: lines.map(line => this.toLineView(line, format)),
            sourceDocument,
            receipts,
            canAddReceipts,
            lacksDeliveryProof: canAddReceipts && this.needsDeliveryProof(details) && !receipts?.some(receipt => receipt.isDeliveryProof),
            showsReceipts: sourceDocument != undefined || (receipts?.length ?? 0) > 0 || canAddReceipts,
            addReceiptLabel: this.labels.addReceiptTo(entry.sequence),
            addDeliveryProofLabel: this.labels.addDeliveryProofTo(entry.sequence)
        };
    }

    private resolveReversalLabel(isReversal: boolean, reversed: JournalEntryDetailsModel | undefined): string | undefined {
        if (!isReversal) {
            return undefined;
        }
        return reversed == undefined ? this.labels.reversal : this.labels.reversalOf(reversed.entry.sequence);
    }

    private resolveReversedByLabel(isReversed: boolean, reversedBy: JournalEntryDetailsModel | undefined): string | undefined {
        if (!isReversed) {
            return undefined;
        }
        return reversedBy == undefined ? this.labels.reversedEntry : this.labels.reversedBy(reversedBy.entry.sequence);
    }

    private toReceiptView(receipt: JournalEntryReceiptModel, details: JournalEntryDetailsModel): JournalReceiptView {
        const { id, name, isDeliveryProof } = receipt;
        const fiscalYear: FiscalYearModel | undefined = this.getFiscalYears().find(({ id: yearId }) => yearId === details.entry.fiscalYearId);
        // what a fiscal year was closed with stays, and one uploaded since can be corrected
        const isKept: boolean = fiscalYear == undefined
            || (fiscalYear.closedAt != undefined && new Date(receipt.uploadedAt).getTime() <= fiscalYear.closedAt.getTime());
        // one marked by mistake can be corrected on every entry
        const canChangeProof: boolean = this.canPost() && (isDeliveryProof || this.needsDeliveryProof(details));
        const action: string = isDeliveryProof ? this.labels.unmarkDeliveryProof : this.labels.markDeliveryProof;
        return {
            id,
            name,
            isDeliveryProof,
            deliveryProofAction: canChangeProof ? action : undefined,
            deliveryProofLabel: isDeliveryProof ? this.labels.unmarkDeliveryProofOf(name) : this.labels.markDeliveryProofOf(name),
            canRemove: this.canPost() && !isKept,
            removeLabel: this.labels.removeReceiptOf(name)
        };
    }

    // nothing is to be proven of a reversed entry, nor of a credit note or a reversal, whose amounts are negative
    private needsDeliveryProof({ vatRecords, reversedByEntryId }: JournalEntryDetailsModel): boolean {
        const kinds: VatUnchargedKindModel[] = this.unchargedKinds.hasValue() ? this.unchargedKinds.value() : [];
        const isDelivery: boolean = vatRecords?.some(({ kind, net }) => {
            return Number(net) > 0 && kinds.some(({ name, needsDeliveryProof }) => needsDeliveryProof && name === kind);
        }) ?? false;
        return isDelivery && reversedByEntryId == undefined;
    }

    private toLineView(line: JournalEntryLineModel, format: Intl.NumberFormat): JournalLineView {
        return {
            id: line.id,
            account: this.accountNames().get(line.accountId) ?? line.accountId,
            debit: line.debit == undefined ? '' : this.formatAmount(line.debit, format),
            credit: line.credit == undefined ? '' : this.formatAmount(line.credit, format)
        };
    }

    private getAccountName(account: BookkeepingAccountModel): string {
        return BookkeepingAccountUtilities.getLabel(account);
    }

    private getAccounts(): BookkeepingAccountModel[] {
        return this.accounts.hasValue() ? this.accounts.value() ?? [] : [];
    }
}