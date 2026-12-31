import { inject, Injectable } from '@angular/core';
import { EntityClass, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { CalendarConnectionService } from '@service-soft/ngx-web-dav/api';
import { NewUserCalendarConnectionModel, UserCalendarConnectionModel } from 'zibri-contract';

import { CalendarConnection } from './calendar-connection.entity';

/**
 * The calendar connection of the current user for the dialogs of ngx-entity, at the api of provideWebDavConfig, which
 * adds, changes and removes it through the CalendarConnectionService. `ngx-web-dav-calendar-connection` provides its
 * own; provide it in the providers of a component of yours to use it there.
 */
@Injectable()
export class CalendarConnectionFormService extends EntityService<CalendarConnection> {
    private readonly connectionService: CalendarConnectionService = inject(CalendarConnectionService);

    /**
     * The class of the connection, whose decorators describe it.
     */
    readonly entity: EntityClass<CalendarConnection> = CalendarConnection;

    /**
     * The url of the routes of the calendar connection, from provideWebDavConfig.
     */
    readonly baseUrl: string = this.connectionService.resolveUrl();

    /**
     * A user has one connection at most.
     */
    override readonly paged: boolean = false;

    /**
     * Adds the connection, which the api adds once it reached the calendar with it. Rejects with the error of the request
     * when the api refuses it, like with a problem at the path of a calendar that is missing.
     * @param values - The connection, with its password, which the form requires.
     * @returns The connection added, without its password.
     */
    override async create(values: Partial<CalendarConnection>): Promise<CalendarConnection> {
        const { kind, url, username, password, calendarPath } = values;
        // the form requires each, so they are missing only for a caller of its own
        if (kind == undefined || url == undefined || username == undefined || password == undefined || calendarPath == undefined) {
            throw new Error('A calendar connection needs its kind, url, username, password and calendarPath.');
        }
        const connection: NewUserCalendarConnectionModel = { kind, url, username, password, calendarPath };
        return this.toEntity(await this.connectionService.createConnection(connection));
    }

    /**
     * Changes the connection, sending only what changed. A changed server, url, username, password or calendar is tested
     * by the api first, and so is a paused connection, which then resumes. An empty password keeps the stored one.
     * @param original - The connection as it was loaded.
     * @param current - The connection with the user's changes.
     * @returns The connection changed, without its password.
     */
    override async update(original: CalendarConnection, current: Partial<CalendarConnection>): Promise<CalendarConnection> {
        const changes: Partial<CalendarConnection> = EntityUtilities.resolveChanges(this.entity, original, current);
        return this.toEntity(await this.connectionService.updateConnection(changes));
    }

    /**
     * Removes the connection. What was written into the calendar stays in it.
     */
    override async delete(): Promise<void> {
        await this.connectionService.deleteConnection();
    }

    private toEntity(connection: UserCalendarConnectionModel): CalendarConnection {
        return EntityUtilities.resolveFromJson(this.entity, connection);
    }
}