import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NewUserCalendarConnectionModel, UserCalendarConnectionChangeModel, UserCalendarConnectionModel, UserCalendarConnectionViewModel } from 'zibri-contract';

import { WebDavConfig } from './web-dav-config.model';
import { WEB_DAV_CONFIG } from './web-dav-config.provider';

/**
 * Sends the requests of the routes of the calendar connection of the current user at the calendarConnectionUrl of
 * provideWebDavConfig: `GET /` for the connection, `POST /` to add it, `PATCH /` to change it, `POST /test` to test it
 * again and `DELETE /` to remove it. It answers the models of zibri-contract, never with a password. It needs
 * HttpClient, from provideHttpClient.
 */
@Service()
export class CalendarConnectionService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: WebDavConfig = inject(WEB_DAV_CONFIG);

    /**
     * Loads the connection of the current user.
     * @returns The connection, or null while they have none.
     */
    async resolveConnection(): Promise<UserCalendarConnectionModel | null> {
        const view: UserCalendarConnectionViewModel = await firstValueFrom(
            this.http.get<UserCalendarConnectionViewModel>(this.resolveUrl())
        );
        return view.connection;
    }

    /**
     * Adds the connection of the current user, which the api adds once it reached the calendar with it. Rejects with the
     * error of the request when the api refuses it, like with 400 for a calendar that is missing or 409 when the user
     * has one already.
     * @param connection - The connection, with its password.
     * @returns The connection added, without its password.
     */
    async createConnection(connection: NewUserCalendarConnectionModel): Promise<UserCalendarConnectionModel> {
        return await firstValueFrom(this.http.post<UserCalendarConnectionModel>(this.resolveUrl(), connection));
    }

    /**
     * Changes the connection of the current user. A changed kind, url, username, password or calendar is tested by the
     * api first, and so is a paused connection, which then resumes. Rejects with 400 when the test fails.
     * @param change - What changes, each value left out stays.
     * @returns The connection changed, without its password.
     */
    async updateConnection(change: UserCalendarConnectionChangeModel): Promise<UserCalendarConnectionModel> {
        return await firstValueFrom(this.http.patch<UserCalendarConnectionModel>(this.resolveUrl(), change));
    }

    /**
     * Tests the connection of the current user again, which resumes it when it was paused. Rejects with 400 when the test
     * fails, whose problems say what to change.
     * @returns The connection as it is after the test.
     */
    async testConnection(): Promise<UserCalendarConnectionModel> {
        return await firstValueFrom(this.http.post<UserCalendarConnectionModel>(`${this.resolveUrl()}/test`, {}));
    }

    /**
     * Removes the connection of the current user. What was written into the calendar stays in it.
     */
    async deleteConnection(): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl()));
    }

    /**
     * Resolves the url of the routes of the calendar connection, the calendarConnectionUrl of provideWebDavConfig.
     * @returns The url.
     * @throws {Error} When provideWebDavConfig has no calendarConnectionUrl.
     */
    resolveUrl(): string {
        const url: string | undefined = this.config.calendarConnectionUrl;
        if (url == undefined) {
            throw new Error('The CalendarConnectionService needs the url of the routes of the calendar connection of your api. '
                + 'Add provideWebDavConfig({ calendarConnectionUrl }) to the providers of your app.');
        }
        return url;
    }
}