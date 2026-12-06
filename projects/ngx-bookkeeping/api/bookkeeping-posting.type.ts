import { ExpenseModel, JournalEntryDetailsModel } from 'zibri-contract';

/**
 * What posted to the books: the entry posted, like a reversal, or the expense whose recording or correction posted its
 * entry, whose id is its `postedEntryId`.
 */
export type BookkeepingPosting = JournalEntryDetailsModel | ExpenseModel;