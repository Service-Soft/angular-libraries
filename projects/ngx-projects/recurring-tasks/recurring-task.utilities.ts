import { ProjectDayUtilities, RecurringTasksLabels } from '@service-soft/ngx-projects/api';
import { TaskRecurrenceModel } from 'zibri-contract';

/**
 * Writes the recurrence of a recurring task in words, like 'Every year, in July, on day 31', in the language of the
 * app.
 */
export abstract class RecurringTaskUtilities {
    /**
     * Writes a recurrence in words.
     * @param recurrence - The recurrence.
     * @param labels - The texts of the recurring tasks.
     * @param locale - The locale of the names of weekdays and months, like the LOCALE_ID of the app.
     * @returns The recurrence, like 'Every 2 weeks, on Monday and Friday'.
     */
    static resolveSummary(recurrence: TaskRecurrenceModel, labels: RecurringTasksLabels, locale: string): string {
        const every: string = recurrence.every === 1
            ? labels.everyUnit[recurrence.unit]
            : labels.everyUnits[recurrence.unit](recurrence.every);
        const parts: string[] = [every];
        if (recurrence.unit === 'week' && recurrence.weekdays?.length) {
            parts.push(labels.onWeekdays(ProjectDayUtilities.formatWeekdays(recurrence.weekdays, locale)));
        }
        if (recurrence.unit === 'year' && recurrence.month != undefined) {
            parts.push(labels.inMonth(ProjectDayUtilities.getMonthName(recurrence.month, locale)));
        }
        if ((recurrence.unit === 'month' || recurrence.unit === 'year') && recurrence.dayOfMonth != undefined) {
            parts.push(recurrence.dayOfMonth === -1 ? labels.onLastDayOfMonth : labels.onDayOfMonth(recurrence.dayOfMonth));
        }
        return parts.join(', ');
    }
}