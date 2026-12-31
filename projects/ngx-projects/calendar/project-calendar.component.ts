import { booleanAttribute,
    Component,
    computed,
    inject,
    input,
    InputSignal,
    InputSignalWithTransform,
    linkedSignal,
    resource,
    ResourceRef,
    Signal,
    signal,
    WritableSignal } from '@angular/core';
import { EntityEditorComponent } from '@service-soft/ngx-entity/editor';
import { StringOption } from '@service-soft/ngx-entity/entity';
import { ProjectCalendarLabels, ProjectDayUtilities, ProjectsAlertsComponent, ProjectsViewDirective } from '@service-soft/ngx-projects/api';
import { WEB_DAV_CONFIG, WebDavConfig, WebDavConnectionsService } from '@service-soft/ngx-web-dav/api';
import { HeadingComponent } from '@service-soft/ui/heading';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ProjectCalendarModel, ProjectCalendarSyncTargetModel, TenantWebDavConnectionModel } from 'zibri-contract';

import { ProjectCalendarValueView } from './project-calendar-value-view.model';
import { ProjectCalendarValuesComponent } from './project-calendar-values.component';
import { ProjectWorkingCalendar } from './project-working-calendar.entity';
import { ProjectWorkingCalendarService } from './project-working-calendar.service';
import { ProjectWorkingCalendarUtilities } from './project-working-calendar.utilities';

/**
 * The working calendar of a project or of the tenant of the api of provideProjectsConfig, which keeps the due dates of
 * recurring tasks to working days: `<ngx-project-calendar [projectId]="id" canManage />`, or without a `projectId`
 * the one of the tenant, which its projects take what they leave unset from. The working weekdays, the holiday
 * calendar of your app and what happens to a due date on a day off, each set here or taken from above, the project
 * above or the tenant. With `canManage`, like `projects.manage`, the user changes them in an `ngx-entity-editor`
 * of ngx-entity, which saves only what they changed: a value left empty is taken from above, which the empty field
 * says. In an app that gives the WebDAV connections of the tenant with provideWebDavConfig of ngx-web-dav, the calendar
 * the due dates of the tasks are written into is set the same way: one of the connections, which the view loads, and
 * the path of a calendar on its server, or none.
 */
@Component({
    selector: 'ngx-project-calendar',
    templateUrl: './project-calendar.component.html',
    imports: [EntityEditorComponent, HeadingComponent, LoadingDirective, ProjectCalendarValuesComponent, ProjectsAlertsComponent],
    // the services of the entities here rather than in the root, so they read with the ProjectsService of where it is used.
    providers: [ProjectWorkingCalendarService],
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

    /**
     * The service the form saves the calendar with.
     */
    protected readonly calendarService: ProjectWorkingCalendarService = inject(ProjectWorkingCalendarService);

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
     * The calendars the due dates can be written into, none first, where they are chosen here.
     */
    private readonly calendarOptions: Signal<StringOption[]> = computed(() => this.showsCalendarSync()
        ? [
            { label: this.labels.noCalendarSync, value: ProjectWorkingCalendarUtilities.NO_CALENDAR },
            ...this.connections().map(connection => ({ label: connection.name, value: connection.id }))
        ]
        : []);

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
     * The calendar the form changes, once it loaded. It stays as it was saved while the calendars to choose from load
     * again, which the calendar loaded before the save would undo.
     */
    protected readonly form: WritableSignal<ProjectWorkingCalendar | undefined> = linkedSignal({
        source: () => ({ model: this.calendar.hasValue() ? this.calendar.value() : undefined, options: this.calendarOptions() }),
        computation: (source, previous): ProjectWorkingCalendar | undefined => {
            if (source.model == undefined) {
                return undefined;
            }
            return previous?.value != undefined && previous.source.model === source.model
                ? { ...previous.value, calendarOptions: source.options }
                : ProjectWorkingCalendarUtilities.resolveCalendar(source.model, source.options);
        }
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
            ...this.showsCalendarSync() || calendar.effective.calendarSync != undefined ? [calendarSync] : [],
            // left out for an app whose api writes into no calendars of assignees
            ...this.config.assigneeCalendars ? [this.resolveAssigneeCalendarsValue(calendar)] : []
        ];
    });

    /**
     * Takes the calendar the form saved, and says so.
     * @param calendar - The calendar as the api saved it.
     */
    protected saved(calendar: ProjectWorkingCalendar): void {
        this.form.set(calendar);
        this.announcement.set(this.labels.saved);
    }

    private resolveAssigneeCalendarsValue(calendar: ProjectCalendarModel): ProjectCalendarValueView {
        return {
            label: this.commonLabels.assigneeCalendars,
            value: this.commonLabels.assigneeCalendarsChoices[calendar.effective.assigneeCalendars ? 'on' : 'off'],
            inherited: calendar.own.assigneeCalendars == undefined
        };
    }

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