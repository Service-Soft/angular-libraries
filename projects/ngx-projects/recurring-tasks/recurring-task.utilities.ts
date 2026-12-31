import { AssigneeCalendarsUtilities, ProjectDayUtilities, RecurringTasksLabels } from '@service-soft/ngx-projects/api';
import { NewRecurringTaskModel, RecurringTaskModel, TaskRecurrenceModel } from 'zibri-contract';

import { RecurringTaskRecurrence } from './recurring-task-recurrence.entity';
import { RecurringTask } from './recurring-task.entity';

/**
 * Writes the recurrence of a recurring task in words, like 'Every year, in July, on day 31', in the language of the
 * app, and turns recurring tasks of the api into the ones of the form and back.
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

    /**
     * Resolves the recurring task of the form from one of the api: its days as dates of the browser, the day -1 of the
     * month as lastDayOfMonth, and what is null as undefined.
     * @param model - The recurring task as the api answers it.
     * @returns The recurring task.
     */
    static resolveRecurringTask(model: RecurringTaskModel): RecurringTask {
        const recurrence: TaskRecurrenceModel = model.recurrence;
        // a plain object, which the form compares with what the user changed it to.
        const formRecurrence: RecurringTaskRecurrence = {
            every: recurrence.every,
            unit: recurrence.unit,
            weekdays: recurrence.weekdays ?? [],
            month: recurrence.month ?? undefined,
            dayOfMonth: recurrence.dayOfMonth == undefined || recurrence.dayOfMonth === -1 ? undefined : recurrence.dayOfMonth,
            lastDayOfMonth: recurrence.dayOfMonth === -1,
            until: recurrence.until == undefined ? undefined : ProjectDayUtilities.getDate(recurrence.until),
            count: recurrence.count ?? undefined
        };
        return Object.assign(new RecurringTask(), {
            id: model.id,
            projectId: model.projectId,
            title: model.title,
            description: model.description ?? undefined,
            recurrence: formRecurrence,
            startsOn: ProjectDayUtilities.getDate(model.startsOn),
            timezone: model.timezone,
            leadTimeInDays: model.leadTimeInDays,
            nonWorkingDay: model.nonWorkingDay ?? undefined,
            assigneeCalendars: AssigneeCalendarsUtilities.getChoice(model.assigneeCalendars),
            paused: model.pausedAt != undefined
        });
    }

    /* eslint-disable unicorn/no-null -- the api clears what is null and keeps what is absent */

    /**
     * Resolves a recurring task as the api takes it from one of the form: its dates as days, lastDayOfMonth as the day
     * -1 of the month, only the values the unit of its recurrence takes, and what is empty as null.
     * @param recurringTask - The values of the recurring task.
     * @returns The recurring task as the api takes it.
     */
    static resolveModel(recurringTask: Partial<RecurringTask>): NewRecurringTaskModel {
        const description: string = recurringTask.description?.trim() ?? '';
        return {
            title: recurringTask.title?.trim() ?? '',
            description: description === '' ? null : description,
            recurrence: this.resolveRecurrenceModel(recurringTask.recurrence ?? {}),
            startsOn: recurringTask.startsOn == undefined ? '' : ProjectDayUtilities.getDay(recurringTask.startsOn),
            timezone: recurringTask.timezone?.trim() ?? '',
            leadTimeInDays: recurringTask.leadTimeInDays ?? 14,
            nonWorkingDay: recurringTask.nonWorkingDay ?? null,
            // left out unless chosen, which an api without the calendars of assignees doesn't take
            ...recurringTask.assigneeCalendars == undefined
                ? {}
                : { assigneeCalendars: AssigneeCalendarsUtilities.getValue(recurringTask.assigneeCalendars) }
        };
    }

    /**
     * Resolves a recurrence as the api takes it from one of the form, with only the values its unit takes.
     * @param recurrence - The values of the recurrence.
     * @returns The recurrence as the api takes it.
     */
    static resolveRecurrenceModel(recurrence: Partial<RecurringTaskRecurrence>): TaskRecurrenceModel {
        const unit: TaskRecurrenceModel['unit'] = recurrence.unit ?? 'year';
        const monthly: boolean = unit === 'month' || unit === 'year';
        const lastDay: number | undefined = recurrence.lastDayOfMonth === true ? -1 : recurrence.dayOfMonth;
        return {
            every: recurrence.every ?? 1,
            unit,
            weekdays: unit === 'week' && recurrence.weekdays?.length ? recurrence.weekdays : null,
            dayOfMonth: monthly ? lastDay ?? null : null,
            month: unit === 'year' ? recurrence.month ?? null : null,
            until: recurrence.until == undefined ? null : ProjectDayUtilities.getDay(recurrence.until),
            count: recurrence.count ?? null
        };
    }

    /* eslint-enable unicorn/no-null */
}