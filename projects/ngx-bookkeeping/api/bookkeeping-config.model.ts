import { ConfirmDialogData } from '@service-soft/ui/dialog';
import { HeadingLevel } from '@service-soft/ui/heading';

import { BookkeepingLabels } from './bookkeeping-labels.model';
import { BookkeepingPaths } from './bookkeeping-paths.model';

/**
 * Where the books are, and the values their views use.
 */
export type BookkeepingConfig = {
    /**
     * The url of the bookkeeping routes of your api, like 'https://api.example.com/bookkeeping'. Undefined until
     * provideBookkeepingConfig sets it, which every request needs.
     */
    baseUrl: string | undefined,
    /**
     * The paths of the routes below the baseUrl.
     */
    paths: BookkeepingPaths,
    /**
     * How many entries a page of the journal has.
     */
    pageSize: number,
    /**
     * How the days of the books are shown, as the options of Intl.DateTimeFormat in the LOCALE_ID of the app. By
     * default like the date inputs of ui write them: '12/31/2026' in 'en-US' or '31.12.2026' in 'de'.
     */
    dateFormat: Intl.DateTimeFormatOptions,
    /**
     * The level of the headings inside the views, like the sections of a fiscal year. Their sections are headed one
     * level below.
     */
    headingLevel: HeadingLevel,
    /**
     * The size classes a company can have had before the first fiscal year of its books, by the value the api takes,
     * with what the option of each is called. Replaced as a whole by provideBookkeepingConfig.
     */
    sizeClasses: Record<string, string>,
    /**
     * The conformances of the api, the rules of a law the books are held to, by their name, with what they are called,
     * like `{ 'ug-legal-reserve': 'Legal reserve of a UG' }`. The closing shows who proposes an entry by it, or by
     * the name the config doesn't call anything.
     */
    conformances: Record<string, string>,
    /**
     * Whether the user may reopen a closed fiscal year, like with `bookkeeping.reopen-fiscal-year`, which the fiscal
     * years show the button by while their `canReopen` isn't set. False by default.
     */
    canReopen: boolean,
    /**
     * Whether the user may enter, change, delete, record and correct expenses, like with
     * `bookkeeping.expenses.manage`, which the expenses show their buttons by while their `canManage` isn't set. False
     * by default.
     */
    canManageExpenses: boolean,
    /**
     * The texts of the views.
     */
    labels: BookkeepingLabels,
    /**
     * The question before posting an entry proposed before closing.
     */
    postProposalConfirmDialogData: ConfirmDialogData,
    /**
     * The question before closing a fiscal year.
     */
    closeConfirmDialogData: ConfirmDialogData,
    /**
     * The question before recording an expense.
     */
    recordExpenseConfirmDialogData: ConfirmDialogData,
    /**
     * The question before deleting the draft of an expense.
     */
    deleteExpenseConfirmDialogData: ConfirmDialogData
};