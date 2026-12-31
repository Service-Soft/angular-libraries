import { inject, Service } from '@angular/core';
import { ExpenseModel, JournalEntryModel } from 'zibri-contract';

import { BookkeepingConfig } from './bookkeeping-config.model';
import { BOOKKEEPING_CONFIG } from './bookkeeping-config.provider';
import { BookkeepingSourceDocument } from './bookkeeping-source-document.model';
import { BookkeepingService } from './bookkeeping.service';

/**
 * The `sourceType` of an entry an expense posted.
 */
const EXPENSE_SOURCE_TYPE: string = 'bookkeeping.expense';

/**
 * Resolves the documents of what posted the entries of the journal, which it offers for download beside their
 * receipts: the receipt of an expense. An app whose api posts entries from other sources, like invoices or matches of
 * bank transactions, extends it, adds their documents in `resolveDocuments` to those of `super.resolveDocuments`, and
 * provides it with `{ provide: BookkeepingSourceDocumentService, useExisting: MySourceDocumentService }`.
 */
@Service()
export class BookkeepingSourceDocumentService {
    /**
     * Sends the requests of the books.
     */
    protected readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * Resolves the documents of what posted entries: the receipt of each expense that has one. An entry posted by hand,
     * from a source without a document, or from one that couldn't be loaded has none.
     * @param entries - The entries, like those of a page of the journal.
     * @returns The document of each entry that has one, by the id of the entry.
     */
    async resolveDocuments(entries: JournalEntryModel[]): Promise<Map<string, BookkeepingSourceDocument>> {
        // the id of each entry an expense posted, with the id of the expense
        const ofExpenses: [string, string][] = entries.flatMap(({ id, sourceType, sourceId }) => {
            return sourceType === EXPENSE_SOURCE_TYPE && sourceId != undefined ? [[id, sourceId]] : [];
        });
        // one expense that can't be loaded, like one the user may not read, leaves the documents of the others
        const resolved: PromiseSettledResult<[string, BookkeepingSourceDocument | undefined]>[] = await Promise.allSettled(
            ofExpenses.map(async ([entryId, expenseId]) => [entryId, await this.resolveExpenseDocument(expenseId)])
        );
        const res: Map<string, BookkeepingSourceDocument> = new Map();
        for (const result of resolved) {
            if (result.status === 'fulfilled' && result.value[1] != undefined) {
                res.set(result.value[0], result.value[1]);
            }
        }
        return res;
    }

    private async resolveExpenseDocument(id: string): Promise<BookkeepingSourceDocument | undefined> {
        const expense: ExpenseModel = await this.bookkeepingService.resolveExpense(id);
        if (expense.receiptId == undefined) {
            return undefined;
        }
        return {
            name: this.config.labels.journal.expenseDocument(expense.documentNumber),
            url: this.bookkeepingService.getReceiptFileUrl(expense.receiptId)
        };
    }
}