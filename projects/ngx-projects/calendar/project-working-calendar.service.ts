import { inject, Injectable } from '@angular/core';
import { EntityService } from '@service-soft/ngx-entity/service';
import { ProjectsService } from '@service-soft/ngx-projects/api';
import { ProjectCalendarModel, WorkingCalendarChangeModel } from 'zibri-contract';

import { ProjectWorkingCalendar } from './project-working-calendar.entity';
import { ProjectWorkingCalendarUtilities } from './project-working-calendar.utilities';

/**
 * Saves the working calendars of the api of provideProjectsConfig for ngx-entity, like the form of the working calendar
 * does, through the ProjectsService: the one of its `projectId`, or of the tenant without one, sending only what the
 * user changed.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class ProjectWorkingCalendarService extends EntityService<ProjectWorkingCalendar> {
    private readonly projectsService: ProjectsService = inject(ProjectsService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof ProjectWorkingCalendar = ProjectWorkingCalendar;

    // the calendars are below their project, or the projects for the one of the tenant
    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.projectsService.resolveProjectsUrl();

    // a calendar is named by its project, the one of the tenant by none.
    override findId(calendar: Partial<ProjectWorkingCalendar>): string | undefined {
        return calendar.projectId;
    }

    // only what changed, with the calendars it offers as they were.
    override async update(original: ProjectWorkingCalendar, current: Partial<ProjectWorkingCalendar>): Promise<ProjectWorkingCalendar> {
        const change: WorkingCalendarChangeModel = ProjectWorkingCalendarUtilities.resolveChange(original, current);
        const saved: ProjectCalendarModel = await this.projectsService.updateCalendar(original.projectId, change);
        return ProjectWorkingCalendarUtilities.resolveCalendar(saved, original.calendarOptions);
    }
}