import { InputOption } from '@service-soft/ui/input';
import { JournalEntryDetailsModel, JournalEntryPageModel, JournalEntryQueryModel } from 'zibri-contract';

import { BookkeepingConfig } from './bookkeeping-config.model';
import { BookkeepingDayUtilities } from './bookkeeping-day.utilities';
import { BookkeepingService } from './bookkeeping.service';

// the most entries a page of the journal holds, see JournalEntryQueryModel.
const PAGE_LIMIT: number = 100;

/**
 * The journal entries as a value naming one offers them: by their number, their posting day and their text, like
 * "Entry 4 · 03/10/2026 · Invoice RE-2026-0001".
 */
export abstract class JournalEntryOptionUtilities {
    /**
     * Resolves every entry a query matches, loading the pages of the journal one after the other.
     * @param service - The service of the books.
     * @param query - What the entries are filtered by, like a fiscal year or an account, and their order.
     * @returns The entries.
     */
    static async resolveEntries(
        service: BookkeepingService,
        query: Omit<JournalEntryQueryModel, 'page' | 'limit'>
    ): Promise<JournalEntryDetailsModel[]> {
        const entries: JournalEntryDetailsModel[] = [];
        for (let page: number = 1; ; page++) {
            const result: JournalEntryPageModel = await service.resolveEntries({ ...query, page, limit: PAGE_LIMIT });
            entries.push(...result.items);
            if (!result.items.length || entries.length >= result.totalAmount) {
                break;
            }
        }
        return entries;
    }

    /**
     * Resolves the options of entries.
     * @param entries - The entries.
     * @param config - The config of the books, with the texts and the date format.
     * @param locale - The locale the days are written in.
     * @returns An option of each entry, its id as the value.
     */
    static resolveOptions(entries: JournalEntryDetailsModel[], config: BookkeepingConfig, locale: string): InputOption<string>[] {
        return entries.map(({ entry }) => ({
            label: `${config.labels.common.entryNumber(entry.sequence)} · ${BookkeepingDayUtilities.format(entry.postingDate, config.dateFormat, locale)} · ${entry.text}`,
            value: entry.id
        }));
    }
}