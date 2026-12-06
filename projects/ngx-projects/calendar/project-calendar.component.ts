import { booleanAttribute,
    Component,
    computed,
    effect,
    inject,
    input,
    InputSignal,
    InputSignalWithTransform,
    resource,
    ResourceRef,
    Signal,
    signal,
    untracked,
    WritableSignal } from '@angular/core';
import { ProjectCalendarLabels, ProjectDayUtilities, ProjectsAlertsComponent, ProjectsViewDirective, ProjectWeekdaysComponent } from '@service-soft/ngx-projects/api';
import { WEB_DAV_CONFIG, WebDavConfig, WebDavConnectionsService } from '@service-soft/ngx-web-dav/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { NON_WORKING_DAY_RULES,
    NonWorkingDayRule,
    ProjectCalendarModel,
    ProjectCalendarSyncModel,
    ProjectCalendarSyncTargetModel,
    TenantWebDavConnectionModel,
    WorkingCalendarChangeModel,
    WorkingCalendarModel } from 'zibri-contract';

import { ProjectCalendarFieldsetComponent } from './project-calendar-fieldset.component';
import { ProjectCalendarValueView } from './project-calendar-value-view.model';
import { ProjectCalendarValuesComponent } from './project-calendar-values.component';

/**
 * The working calendar of a project or of the tenant of the api of provideProjectsConfig, which keeps the due dates of
 * recurring tasks to working days: `<ngx-project-calendar [projectId]="id" canManage />`, or without a `projectId`
 * the one of the tenant, which its projects take what they leave unset from. The working weekdays, the holiday
 * calendar of your app and what happens to a due date on a day off, each set here or taken from above, the project
 * above or the tenant, whose value shows next to it. With `canManage`, like `projects.manage`, the user changes them.
 * In an app that gives the WebDAV connections of the tenant with provideWebDavConfig of ngx-web-dav, the calendar the
 * due dates of the tasks are written into is set the same way: one of the connections, which the view loads, and the
 * path of a calendar on its server, or none.
 */
@Component({
    selector: 'ngx-project-calendar',
    templateUrl: './project-calendar.component.html',
    imports: [
        ButtonComponent,
        FormComponent,
        HeadingComponent,
        InputSelectComponent,
        InputStringComponent,
        LoadingDirective,
        ProjectCalendarFieldsetComponent,
        ProjectCalendarValuesComponent,
        ProjectsAlertsComponent,
        ProjectWeekdaysComponent
    ],
    host: { class: 'block' }
})
export class ProjectCalendarComponent extends ProjectsViewDirective {
    /**
     * The id of the project, or undefined for the calendar of the tenant.
     */
    readonly projectId: InputSignal<string | undefined> = input<string>();

    /**
     * Whether the user changes the calendar, like with `projects.manage`. The default comes from provideProjectsConfig.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManage, {
        transform: (value: unknown) => value === undefined ? this.config.canManage : booleanAttribute(value)
    });

    /**
     * The texts of the calendar.
     */
    protected readonly labels: ProjectCalendarLabels = this.config.labels.calendar;

    private readonly webDavConfig: WebDavConfig = inject(WEB_DAV_CONFIG);

    private readonly webDavConnectionsService: WebDavConnectionsService = inject(WebDavConnectionsService);

    // loaded again after every change of the connections in the app, like one added in the connections view. Without
    // the url of the connection routes, the app writes the due dates into no calendar, and nothing is loaded
    private readonly connectionsResource: ResourceRef<TenantWebDavConnectionModel[] | undefined> = resource({
        params: () => this.webDavConfig.baseUrl == undefined ? undefined : { revision: this.webDavConnectionsService.revision() },
        loader: async () => await this.webDavConnectionsService.resolveConnections()
    });

    /**
     * The connections of the tenant to servers of calendars, like its Nextcloud, which the due dates can be written
     * into. None without the connection routes, or for a user who may not list them, like one without
     * `web-dav-connections.read`: the calendar of the due dates then shows only where one applies, and isn't changed.
     */
    protected readonly connections: Signal<TenantWebDavConnectionModel[]> = computed(() => {
        return this.connectionsResource.hasValue() ? this.connectionsResource.value() ?? [] : [];
    });

    /**
     * The rules of a due date on a day off.
     */
    protected readonly ruleOptions: InputOption<NonWorkingDayRule>[] = NON_WORKING_DAY_RULES.map(rule => ({
        label: this.labels.rules[rule],
        value: rule
    }));

    /**
     * Whether the working weekdays are taken from above.
     */
    protected readonly inheritWeekdays: WritableSignal<boolean> = signal(true);

    /**
     * The working weekdays set here.
     */
    protected readonly weekdays: WritableSignal<number[]> = signal([]);

    /**
     * Whether the holiday calendar is taken from above.
     */
    protected readonly inheritHolidays: WritableSignal<boolean> = signal(true);

    /**
     * The holiday calendar set here.
     */
    protected readonly holidayCalendarId: WritableSignal<string> = signal('');

    /**
     * Whether the rule of a day off is taken from above.
     */
    protected readonly inheritRule: WritableSignal<boolean> = signal(true);

    /**
     * The rule of a day off set here.
     */
    protected readonly rule: WritableSignal<NonWorkingDayRule | undefined> = signal(undefined);

    /**
     * Whether the calendar of the due dates is changed here: with connections to choose from.
     */
    protected readonly showsCalendarSync: Signal<boolean> = computed(() => this.connections().length > 0);

    /**
     * Whether the tenant has no connection the due dates could be written into, which the user may list, so the view
     * says where the calendar of the due dates comes from.
     */
    protected readonly showsNoConnections: Signal<boolean> = computed(() => {
        return this.connectionsResource.hasValue() && this.connections().length === 0;
    });

    /**
     * Whether the calendar of the due dates is taken from above.
     */
    protected readonly inheritCalendarSync: WritableSignal<boolean> = signal(true);

    /**
     * The connection of the calendar of the due dates set here, or null for none.
     */
    // eslint-disable-next-line unicorn/no-null -- the option of no calendar, which the select tells apart from undefined
    protected readonly connectionId: WritableSignal<string | null | undefined> = signal(null);

    /**
     * The path of the calendar of the due dates set here.
     */
    protected readonly calendarPath: WritableSignal<string> = signal('');

    /**
     * The connections to choose from, after none.
     */
    protected readonly connectionOptions: Signal<InputOption<string | null>[]> = computed(() => [
        // eslint-disable-next-line unicorn/no-null -- the option of no calendar, see connectionId
        { label: this.labels.noCalendarSync, value: null },
        ...this.connections().map(connection => ({ label: connection.name, value: connection.id }))
    ]);

    /**
     * Why the api refused the last change, its paragraphs one per line, or undefined.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly calendar: ResourceRef<ProjectCalendarModel | undefined> = resource({
        params: () => ({ projectId: this.projectId() }),
        loader: async ({ params }) => await this.projectsService.resolveCalendar(params.projectId)
    });

    /**
     * Whether the calendar is loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.calendar.isLoading() || this.connectionsResource.isLoading());

    /**
     * Whether the calendar couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.calendar.error() != undefined);

    /**
     * The heading, which says whose calendar it is.
     */
    protected readonly heading: Signal<string> = computed(() => {
        return this.projectId() == undefined ? this.labels.tenantCalendar : this.labels.projectCalendar;
    });

    /**
     * What applies, with what is taken from above.
     */
    protected readonly effective: Signal<WorkingCalendarModel | undefined> = computed(() => {
        return this.calendar.hasValue() ? this.calendar.value()?.effective : undefined;
    });

    /**
     * The values as they show to a user who reads them.
     */
    protected readonly values: Signal<ProjectCalendarValueView[]> = computed(() => {
        const calendar: ProjectCalendarModel | undefined = this.calendar.hasValue() ? this.calendar.value() : undefined;
        if (calendar == undefined) {
            return [];
        }
        const calendarSync: ProjectCalendarValueView = {
            label: this.labels.calendarSync,
            value: this.formatCalendarSync(calendar.effective.calendarSync),
            inherited: calendar.own.calendarSync == undefined
        };
        return [
            {
                label: this.labels.workingWeekdays,
                value: this.formatWeekdays(calendar.effective.workingWeekdays),
                inherited: calendar.own.workingWeekdays == undefined
            },
            {
                label: this.labels.holidayCalendar,
                value: calendar.effective.holidayCalendarId ?? this.labels.noHolidayCalendar,
                inherited: calendar.own.holidayCalendarId == undefined
            },
            {
                label: this.labels.nonWorkingDay,
                value: this.labels.rules[calendar.effective.nonWorkingDay],
                inherited: calendar.own.nonWorkingDay == undefined
            },
            // left out for an app that writes no due dates into calendars, which has no connections
            ...this.showsCalendarSync() || calendar.effective.calendarSync != undefined ? [calendarSync] : []
        ];
    });

    /**
     * The working weekdays from above, as they show next to their checkbox.
     */
    protected readonly inheritedWeekdays: Signal<string> = computed(() => {
        return this.labels.inherited(this.formatWeekdays(this.effective()?.workingWeekdays ?? []));
    });

    /**
     * The holiday calendar from above.
     */
    protected readonly inheritedHolidays: Signal<string> = computed(() => {
        return this.labels.inherited(this.effective()?.holidayCalendarId ?? this.labels.noHolidayCalendar);
    });

    /**
     * The rule of a day off from above.
     */
    protected readonly inheritedRule: Signal<string> = computed(() => {
        const rule: NonWorkingDayRule | undefined = this.effective()?.nonWorkingDay;
        return this.labels.inherited(rule == undefined ? '' : this.labels.rules[rule]);
    });

    /**
     * The calendar of the due dates from above.
     */
    protected readonly inheritedCalendarSync: Signal<string> = computed(() => {
        return this.labels.inherited(this.formatCalendarSync(this.effective()?.calendarSync));
    });

    constructor() {
        super();
        // the form starts with what the calendar sets itself, and what applies where it sets nothing
        effect(() => {
            const calendar: ProjectCalendarModel | undefined = this.calendar.hasValue() ? this.calendar.value() : undefined;
            if (calendar != undefined) {
                untracked(() => this.fill(calendar));
            }
        });
    }

    /**
     * Saves the form: each value set here, or null to take it from above.
     */
    protected async save(): Promise<void> {
        this.error.set(undefined);
        this.announcement.set('');
        try {
            const saved: ProjectCalendarModel = await this.projectsService.updateCalendar(this.projectId(), this.resolveChange());
            this.calendar.set(saved);
            this.announcement.set(this.labels.saved);
        }
        catch (error) {
            this.error.set(this.resolveErrorMessage(error));
        }
    }

    private fill(calendar: ProjectCalendarModel): void {
        this.inheritWeekdays.set(calendar.own.workingWeekdays == undefined);
        this.weekdays.set(calendar.own.workingWeekdays ?? calendar.effective.workingWeekdays);
        this.inheritHolidays.set(calendar.own.holidayCalendarId == undefined);
        this.holidayCalendarId.set(calendar.own.holidayCalendarId ?? calendar.effective.holidayCalendarId ?? '');
        this.inheritRule.set(calendar.own.nonWorkingDay == undefined);
        this.rule.set(calendar.own.nonWorkingDay ?? calendar.effective.nonWorkingDay);
        this.inheritCalendarSync.set(calendar.own.calendarSync == undefined);
        const target: ProjectCalendarSyncTargetModel | null = calendar.own.calendarSync == undefined
            ? calendar.effective.calendarSync
            : calendar.own.calendarSync.target;
        // eslint-disable-next-line unicorn/no-null -- the option of no calendar, see connectionId
        this.connectionId.set(target?.connectionId ?? null);
        this.calendarPath.set(target?.calendarPath ?? '');
    }

    /* eslint-disable unicorn/no-null -- the api takes a value from above when it is null, and keeps it when it is absent */

    // the change of the form: each value set here, or null to take it from above
    private resolveChange(): WorkingCalendarChangeModel {
        const holidayCalendarId: string = this.holidayCalendarId().trim();
        return {
            workingWeekdays: this.inheritWeekdays() ? null : [...this.weekdays()].sort((a, b) => a - b),
            holidayCalendarId: this.inheritHolidays() || holidayCalendarId === '' ? null : holidayCalendarId,
            nonWorkingDay: this.inheritRule() ? null : this.rule() ?? null,
            // unchanged where it isn't shown
            ...this.showsCalendarSync() ? { calendarSync: this.getCalendarSyncChange() } : {}
        };
    }

    /**
     * Gets the calendar of the due dates the form sets: null to take it from above, a target of null for none.
     * @returns The change.
     */
    private getCalendarSyncChange(): ProjectCalendarSyncModel | null {
        if (this.inheritCalendarSync()) {
            return null;
        }
        const connectionId: string | null | undefined = this.connectionId();
        return { target: connectionId == undefined ? null : { connectionId, calendarPath: this.calendarPath().trim() } };
    }

    /* eslint-enable unicorn/no-null */

    private formatWeekdays(weekdays: number[]): string {
        return ProjectDayUtilities.formatWeekdays(weekdays, this.locale);
    }

    private formatCalendarSync(target: ProjectCalendarSyncTargetModel | null | undefined): string {
        if (target == undefined) {
            return this.labels.noCalendarSync;
        }
        // a connection the user may not list, or one deleted meanwhile, shows by its id
        const name: string = this.connections().find(connection => connection.id === target.connectionId)?.name ?? target.connectionId;
        return this.labels.calendarSyncTarget(name, target.calendarPath);
    }
}