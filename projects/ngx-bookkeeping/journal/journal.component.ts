import { Component, computed, inject, linkedSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BookkeepingDayUtilities, BookkeepingJournalLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { DialogService } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { InputOption } from '@service-soft/ui/input';
import { InputAutocompleteComponent } from '@service-soft/ui/input-autocomplete';
import { InputDateRange, InputDateRangeComponent } from '@service-soft/ui/input-date-range';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { PaginationComponent } from '@service-soft/ui/pagination';
import { BookkeepingAccountModel, FiscalYearModel, JournalEntryDetailsModel, JournalEntryLineModel, JournalEntryPageModel, JournalEntryQueryModel } from 'zibri-contract';

import { JournalEntryReversalDialogComponent } from './journal-entry-reversal-dialog.component';
import { JournalEntryReversalDialogData } from './journal-entry-reversal-dialog-data.model';
import { JournalEntryView } from './journal-entry-view.model';
import { JournalEntryComponent } from './journal-entry.component';
import { JournalLineView } from './journal-line-view.model';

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
     * The last entry the app posted, undefined before the first.
     */
    lastPosting: JournalEntryDetailsModel | undefined
};

/**
 * The journal of the books of provideBookkeepingConfig: `<ngx-journal />`. It shows the entries of a fiscal year, the
 * one of today at first, with their lines, by posting day and number, a page at a time as the api answers it, and
 * filters them by a period of the year and by an account they book on, with the debits and the credits of every entry
 * that matches. An entry is reversed after the user chose the day and the reason of the reversal, and the journal then
 * shows the reversal next to it. The journal of the period downloads as a pdf.
 */
@Component({
    selector: 'ngx-journal',
    templateUrl: './journal.component.html',
    imports: [
        ButtonComponent,
        DataListComponent,
        EmptyStateComponent,
        InputAutocompleteComponent,
        InputDateRangeComponent,
        InputSelectComponent,
        JournalEntryComponent,
        LoadingDirective,
        PaginationComponent
    ],
    host: { class: 'block' }
})
export class JournalComponent extends BookkeepingViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    /**
     * The texts of the journal.
     */
    protected readonly labels: BookkeepingJournalLabels = this.config.labels.journal;

    /**
     * How many entries a page has.
     */
    protected readonly pageSize: number = this.config.pageSize;

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    /**
     * The part of the fiscal year whose entries show, empty for all of it. It starts over with another fiscal year.
     */
    protected readonly period: WritableSignal<InputDateRange> = linkedSignal({
        source: this.fiscalYearId,
        computation: (): InputDateRange => ({ start: undefined, end: undefined })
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

    // the days the user chose, undefined while they chose none or are still typing a period with only one of its days,
    // which shows the whole fiscal year meanwhile.
    private readonly chosenRange: Signal<JournalRange | undefined> = computed(() => {
        const { start, end } = this.period();
        return start == undefined || end == undefined
            ? undefined
            : { from: BookkeepingDayUtilities.resolveDay(start), until: BookkeepingDayUtilities.resolveDay(end) };
    });

    private readonly range: Signal<JournalRange | undefined> = computed(() => {
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYear();
        if (fiscalYear == undefined) {
            return undefined;
        }
        return this.chosenRange() ?? { from: fiscalYear.start, until: fiscalYear.end };
    });

    /**
     * Whether there is a period to download the journal of.
     */
    protected readonly hasRange: Signal<boolean> = computed(() => this.range() != undefined);

    /**
     * The page that shows. It starts over when a filter changes.
     */
    protected readonly page: WritableSignal<number> = linkedSignal({
        source: () => [this.range(), this.accountId()],
        computation: () => 1
    });

    private readonly journal: ResourceRef<JournalEntryPageModel | undefined> = resource({
        params: (): JournalParams | undefined => {
            const fiscalYearId: string | undefined = this.fiscalYear()?.id;
            if (fiscalYearId == undefined) {
                return undefined;
            }
            const accountId: string | undefined = this.accountId();
            return {
                page: this.page(),
                limit: this.pageSize,
                fiscalYearId,
                ...this.chosenRange(),
                ...accountId == undefined ? {} : { accountId },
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

    // the entries of the page, which the api filtered by the account, the days and the fiscal year.
    private readonly entries: Signal<JournalEntryDetailsModel[]> = computed(() => this.entryPage()?.items ?? []);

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
        if (format == undefined) {
            return [];
        }
        return this.entries().map(details => this.toView(details, format));
    });

    /**
     * The debits and the credits of every entry that matches the filters, as the api adds them up, of the lines on the
     * account of the filter when there is one. None while no entry matches.
     */
    protected readonly totals: Signal<DataListItem[]> = computed(() => {
        const format: Intl.NumberFormat | undefined = this.format();
        const page: JournalEntryPageModel | undefined = this.entryPage();
        if (format == undefined || page == undefined || !page.items.length) {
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
        const data: JournalEntryReversalDialogData = { id: entry.id, sequence: entry.sequence };
        const reversal: JournalEntryDetailsModel | undefined = await this.dialogService
            .open<JournalEntryDetailsModel>(JournalEntryReversalDialogComponent, data)
            .closed;
        if (reversal != undefined) {
            // the journal loads again with the lastPosting of the service, and shows the reversal.
            this.announcement.set(this.labels.reversed(entry.sequence, reversal.entry.sequence));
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
        return {
            id: entry.id,
            sequence: entry.sequence,
            title: this.commonLabels.entryNumber(entry.sequence),
            text: entry.text,
            postingDate: this.formatDay(entry.postingDate),
            postingDateIso: BookkeepingDayUtilities.getQueryValue(entry.postingDate),
            documentDate: this.formatDay(entry.documentDate),
            documentReference: entry.documentReference ?? undefined,
            reversal: this.resolveReversalLabel(isReversal, reversed),
            reversedBy: this.resolveReversedByLabel(isReversed, reversedBy),
            canReverse: !isReversal && !isReversed,
            reverseLabel: this.labels.reverseEntry(entry.sequence),
            linesLabel: this.labels.lines(entry.sequence),
            lines: lines.map(line => this.toLineView(line, format))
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

    private toLineView(line: JournalEntryLineModel, format: Intl.NumberFormat): JournalLineView {
        return {
            id: line.id,
            account: this.accountNames().get(line.accountId) ?? line.accountId,
            debit: line.debit == undefined ? '' : this.formatAmount(line.debit, format),
            credit: line.credit == undefined ? '' : this.formatAmount(line.credit, format)
        };
    }

    private getAccountName(account: BookkeepingAccountModel): string {
        return `${account.number} ${account.name}`;
    }

    private getAccounts(): BookkeepingAccountModel[] {
        return this.accounts.hasValue() ? this.accounts.value() ?? [] : [];
    }
}
