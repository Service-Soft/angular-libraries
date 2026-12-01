import { Component, computed, input, InputSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { ProjectDayUtilities, ProjectRoleUtilities, ProjectsViewDirective, RecurringTasksLabels } from '@service-soft/ngx-projects/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { LoadingDirective } from '@service-soft/ui/loading';
import { NewRecurringTaskModel, NON_WORKING_DAY_RULES, NonWorkingDayRule, ProjectWithAccessModel, RECURRENCE_UNITS, RecurrenceUnit, RecurringTaskModel, TaskRecurrenceModel, ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

import { RecurringTaskView } from './recurring-task-view.model';
import { RecurringTaskUtilities } from './recurring-task.utilities';

/**
 * A weekday of the form, with whether it is chosen.
 */
type WeekdayOption = {
    /**
     * The weekday, 0 for Sunday to 6 for Saturday.
     */
    weekday: number,
    /**
     * Its name.
     */
    label: string
};

/**
 * The recurring tasks of a project of the api of provideProjectsConfig:
 * `<ngx-project-recurring-tasks [projectId]="id" />`. Each shows when it is due in words, like 'Every
 * year, in July, on day 31', from and until when, how many days ahead its occurrences are created, and whether it is
 * paused. An editor of a project that isn't archived, by the role the api answers with the project, adds them, changes, pauses, resumes and deletes them: the form
 * holds the recurrence of the api, every so many days, weeks, months or years on the weekdays or the day of the month
 * they take, the first and last day and the most occurrences, the time zone whose days count, the lead time, and what
 * happens to a due date on a day off. Each occurrence is due on a day.
 */
@Component({
    selector: 'ngx-project-recurring-tasks',
    templateUrl: './recurring-tasks.component.html',
    imports: [
        BadgeComponent,
        ButtonComponent,
        CalloutComponent,
        FormComponent,
        HeadingComponent,
        InputBooleanComponent,
        InputDateComponent,
        InputNumberComponent,
        InputSelectComponent,
        InputStringComponent,
        InputTextareaComponent,
        LoadingDirective
    ],
    host: { class: 'block' }
})
export class RecurringTasksComponent extends ProjectsViewDirective {
    /**
     * The id of the project, like from the route with withComponentInputBinding.
     */
    readonly projectId: InputSignal<string> = input.required<string>();

    /**
     * The texts of the recurring tasks.
     */
    protected readonly labels: RecurringTasksLabels = this.config.labels.recurringTasks;

    /**
     * The longest title and description.
     */
    protected readonly limits: typeof ZIBRI_PROJECTS_LIMITS = ZIBRI_PROJECTS_LIMITS;

    /**
     * The units a recurrence repeats in.
     */
    protected readonly unitOptions: InputOption<RecurrenceUnit>[] = RECURRENCE_UNITS.map(unit => ({ label: this.labels.units[unit], value: unit }));

    /**
     * The rules of a due date on a day off.
     */
    protected readonly ruleOptions: InputOption<NonWorkingDayRule>[] = NON_WORKING_DAY_RULES.map(rule => ({ label: this.labels.rules[rule], value: rule }));

    /**
     * The months of a yearly recurrence.
     */
    protected readonly monthOptions: InputOption<number>[] = Array.from({ length: 12 }, (_, index) => ({
        label: ProjectDayUtilities.getMonthName(index + 1, this.locale),
        value: index + 1
    }));

    /**
     * The weekdays of a weekly recurrence, from Monday.
     */
    protected readonly weekdayOptions: WeekdayOption[] = ProjectDayUtilities.getWeekdays().map(weekday => ({
        weekday,
        label: ProjectDayUtilities.getWeekdayName(weekday, this.locale)
    }));

    /**
     * The recurring task the form changes, or undefined for a new one.
     */
    protected readonly changed: WritableSignal<RecurringTaskModel | undefined> = signal(undefined);

    /**
     * Whether the form shows.
     */
    protected readonly formOpen: WritableSignal<boolean> = signal(false);

    /**
     * The title of the form.
     */
    protected readonly title: WritableSignal<string> = signal('');

    /**
     * The description of the form.
     */
    protected readonly description: WritableSignal<string> = signal('');

    /**
     * How many units lie between two occurrences.
     */
    protected readonly every: WritableSignal<number | undefined> = signal<number | undefined>(1);

    /**
     * The unit of the recurrence.
     */
    protected readonly unit: WritableSignal<RecurrenceUnit | undefined> = signal<RecurrenceUnit | undefined>('year');

    /**
     * The weekdays of a weekly recurrence.
     */
    protected readonly weekdays: WritableSignal<number[]> = signal([]);

    /**
     * The day of the month of a monthly or yearly recurrence, undefined for the one of the first day.
     */
    protected readonly dayOfMonth: WritableSignal<number | undefined> = signal(undefined);

    /**
     * Whether it is due on the last day of the month.
     */
    protected readonly lastDayOfMonth: WritableSignal<boolean> = signal(false);

    /**
     * The month of a yearly recurrence, undefined for the one of the first day.
     */
    protected readonly month: WritableSignal<number | undefined> = signal(undefined);

    /**
     * The first day an occurrence may fall on.
     */
    protected readonly startsOn: WritableSignal<Date | undefined> = signal(undefined);

    /**
     * The last day an occurrence may fall on, or undefined.
     */
    protected readonly until: WritableSignal<Date | undefined> = signal(undefined);

    /**
     * The most occurrences, or undefined.
     */
    protected readonly count: WritableSignal<number | undefined> = signal(undefined);

    /**
     * The time zone whose day decides when an occurrence is created.
     */
    protected readonly timezone: WritableSignal<string> = signal(Intl.DateTimeFormat().resolvedOptions().timeZone);

    /**
     * How many days ahead an occurrence is created.
     */
    protected readonly leadTimeInDays: WritableSignal<number | undefined> = signal<number | undefined>(14);

    /**
     * The rule of a due date on a day off, or undefined for the one of the calendar of the project.
     */
    protected readonly nonWorkingDay: WritableSignal<NonWorkingDayRule | undefined> = signal(undefined);

    /**
     * Why the api refused the last change, its paragraphs one per line, or undefined.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly revision: WritableSignal<number> = signal(0);

    private readonly project: ResourceRef<ProjectWithAccessModel | undefined> = resource({
        params: () => this.projectId(),
        loader: async ({ params }) => await this.projectsService.resolveProject(params)
    });

    private readonly recurringTasks: ResourceRef<RecurringTaskModel[] | undefined> = resource({
        params: () => ({ projectId: this.projectId(), revision: this.revision() }),
        loader: async ({ params }) => await this.projectsService.resolveRecurringTasks(params.projectId)
    });

    /**
     * Whether the recurring tasks are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.recurringTasks.isLoading());

    /**
     * Whether the recurring tasks couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.recurringTasks.error() != undefined);

    /**
     * Whether the user writes recurring tasks: an editor of a project that isn't archived, by the role the api answers
     * with the project.
     */
    protected readonly editable: Signal<boolean> = computed(() => {
        const project: ProjectWithAccessModel | undefined = this.project.hasValue() ? this.project.value() : undefined;
        return ProjectRoleUtilities.mayEdit(project?.access.role, project);
    });

    /**
     * The recurring tasks, by title.
     */
    protected readonly rows: Signal<RecurringTaskView[]> = computed(() => {
        const recurringTasks: RecurringTaskModel[] = this.recurringTasks.hasValue() ? this.recurringTasks.value() ?? [] : [];
        return recurringTasks.map(recurringTask => ({
            recurringTask,
            summary: RecurringTaskUtilities.resolveSummary(recurringTask.recurrence, this.labels, this.locale),
            details: [
                this.labels.period(
                    this.formatDay(recurringTask.startsOn),
                    recurringTask.recurrence.until == undefined ? undefined : this.formatDay(recurringTask.recurrence.until)
                ),
                this.labels.createdAhead(recurringTask.leadTimeInDays)
            ].join(' · '),
            paused: recurringTask.pausedAt != undefined
        }));
    });

    /**
     * Whether a weekday is chosen.
     * @param weekday - The weekday.
     * @returns Whether it is.
     */
    protected isWeekday(weekday: number): boolean {
        return this.weekdays().includes(weekday);
    }

    /**
     * Chooses a weekday, or not.
     * @param weekday - The weekday.
     * @param chosen - Whether it is chosen.
     */
    protected setWeekday(weekday: number, chosen: boolean): void {
        this.weekdays.update(weekdays => chosen ? [...new Set([...weekdays, weekday])] : weekdays.filter(candidate => candidate !== weekday));
    }

    /**
     * Shows the form, empty for a new recurring task, or with the values of one to change.
     * @param recurringTask - The recurring task to change, or undefined for a new one.
     */
    protected openForm(recurringTask?: RecurringTaskModel): void {
        const recurrence: TaskRecurrenceModel | undefined = recurringTask?.recurrence;
        this.changed.set(recurringTask);
        this.title.set(recurringTask?.title ?? '');
        this.description.set(recurringTask?.description ?? '');
        this.every.set(recurrence?.every ?? 1);
        this.unit.set(recurrence?.unit ?? 'year');
        this.weekdays.set(recurrence?.weekdays ?? []);
        this.lastDayOfMonth.set(recurrence?.dayOfMonth === -1);
        this.dayOfMonth.set(recurrence?.dayOfMonth == undefined || recurrence.dayOfMonth === -1 ? undefined : recurrence.dayOfMonth);
        this.month.set(recurrence?.month ?? undefined);
        this.startsOn.set(recurringTask == undefined ? undefined : ProjectDayUtilities.getDate(recurringTask.startsOn));
        this.until.set(recurrence?.until == undefined ? undefined : ProjectDayUtilities.getDate(recurrence.until));
        this.count.set(recurrence?.count ?? undefined);
        this.timezone.set(recurringTask?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
        this.leadTimeInDays.set(recurringTask?.leadTimeInDays ?? 14);
        this.nonWorkingDay.set(recurringTask?.nonWorkingDay ?? undefined);
        this.formOpen.set(true);
    }

    /**
     * Hides the form without saving it.
     */
    protected closeForm(): void {
        this.formOpen.set(false);
    }

    /**
     * Saves the form, which it only submits with a title, a recurrence and a first day: a new recurring task, or the
     * changes of the one it changes.
     */
    protected async save(): Promise<void> {
        const startsOn: Date | undefined = this.startsOn();
        if (startsOn == undefined) {
            return;
        }
        const description: string = this.description().trim();
        const recurringTask: NewRecurringTaskModel = {
            title: this.title().trim(),
            description: description === '' ? null : description,
            recurrence: this.resolveRecurrence(),
            startsOn: ProjectDayUtilities.getDay(startsOn),
            timezone: this.timezone().trim(),
            leadTimeInDays: this.leadTimeInDays() ?? 14,
            nonWorkingDay: this.nonWorkingDay() ?? null
        };
        const changed: RecurringTaskModel | undefined = this.changed();
        await this.change(async () => {
            const saved: RecurringTaskModel = changed == undefined
                ? await this.projectsService.createRecurringTask(this.projectId(), recurringTask)
                : await this.projectsService.updateRecurringTask(changed.id, recurringTask);
            this.formOpen.set(false);
            return this.labels.saved(saved.title);
        });
    }

    /**
     * Pauses a recurring task, or resumes a paused one.
     * @param row - The recurring task.
     */
    protected async togglePaused(row: RecurringTaskView): Promise<void> {
        await this.change(async () => {
            const saved: RecurringTaskModel = await this.projectsService.updateRecurringTask(row.recurringTask.id, { paused: !row.paused });
            return this.labels.saved(saved.title);
        });
    }

    /**
     * Deletes a recurring task, after asking.
     * @param row - The recurring task.
     */
    protected async delete(row: RecurringTaskView): Promise<void> {
        if (!await this.confirm(this.labels.deleteQuestion, this.labels.deleteWarning, this.commonLabels.delete)) {
            return;
        }
        await this.change(async () => {
            await this.projectsService.deleteRecurringTask(row.recurringTask.id);
            return '';
        });
    }

    // the recurrence of the form, with only the values its unit takes
    private resolveRecurrence(): TaskRecurrenceModel {
        const unit: RecurrenceUnit = this.unit() ?? 'year';
        const until: Date | undefined = this.until();
        const monthly: boolean = unit === 'month' || unit === 'year';
        return {
            every: this.every() ?? 1,
            unit,
            weekdays: unit === 'week' && this.weekdays().length ? this.weekdays() : null,
            dayOfMonth: monthly ? (this.lastDayOfMonth() ? -1 : this.dayOfMonth() ?? null) : null,
            month: unit === 'year' ? this.month() ?? null : null,
            until: until == undefined ? null : ProjectDayUtilities.getDay(until),
            count: this.count() ?? null
        };
    }

    // a change of the recurring tasks: what the api refuses shows its message, what it does is announced, and the
    // list loads again
    private async change(send: () => Promise<string>): Promise<void> {
        this.error.set(undefined);
        this.announcement.set('');
        try {
            this.announcement.set(await send());
        }
        catch (error) {
            this.error.set(this.resolveErrorMessage(error));
        }
        this.revision.update(revision => revision + 1);
    }
}
