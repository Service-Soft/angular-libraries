import { inject, Injectable } from '@angular/core';
import { EntityClass, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { WebDavConnectionsService } from '@service-soft/ngx-web-dav/api';
import { NewTenantWebDavConnectionModel, TenantWebDavConnectionModel } from 'zibri-contract';

import { WebDavConnection } from './web-dav-connection.entity';

/**
 * The WebDAV connections of the tenant for the table and the dialogs of ngx-entity, at the api of provideWebDavConfig.
 * The route answers every connection at once, by name. A connection is added, changed and deleted through the
 * WebDavConnectionsService, so the views that offer connections, like a select of them, load again with it.
 * `ngx-web-dav-connections` provides its own; provide it in the providers of a component of yours to use it there.
 */
@Injectable()
export class WebDavConnectionService extends EntityService<WebDavConnection> {
    private readonly connectionsService: WebDavConnectionsService = inject(WebDavConnectionsService);

    /**
     * The class of the connections, whose decorators describe them.
     */
    readonly entity: EntityClass<WebDavConnection> = WebDavConnection;

    /**
     * The url of the WebDAV connection routes, from provideWebDavConfig.
     */
    readonly baseUrl: string = this.connectionsService.resolveConnectionsUrl();

    /**
     * The route answers every connection at once.
     */
    override readonly paged: boolean = false;

    /**
     * Adds a connection, which the api adds once it reached the folder with it. Rejects with the error of the request
     * when the api refuses it, like with a problem at the password the server refused.
     * @param values - The connection, with its password, which the form requires.
     * @returns The connection added, without its password.
     */
    override async create(values: Partial<WebDavConnection>): Promise<WebDavConnection> {
        const { name, kind, url, username, password } = values;
        // the form requires each, so they are missing only for a caller of its own
        if (name == undefined || kind == undefined || url == undefined || username == undefined || password == undefined) {
            throw new Error('A WebDAV connection needs its name, kind, url, username and password.');
        }
        const connection: NewTenantWebDavConnectionModel = { name, kind, url, username, password };
        return this.toEntity(await this.connectionsService.createConnection(connection));
    }

    /**
     * Changes a connection, sending only what changed. A changed server, url, username or password is tested by the
     * api first. An empty password keeps the stored one.
     * @param original - The connection as it was loaded.
     * @param current - The connection with the user's changes.
     * @returns The connection changed, without its password.
     */
    override async update(original: WebDavConnection, current: Partial<WebDavConnection>): Promise<WebDavConnection> {
        const changes: Partial<WebDavConnection> = EntityUtilities.resolveChanges(this.entity, original, current);
        return this.toEntity(await this.connectionsService.updateConnection(original.id, changes));
    }

    /**
     * Deletes a connection. Rejects with 409 while something uses it, whose error names each use in its paragraphs.
     * @param entity - The connection.
     */
    override async delete(entity: WebDavConnection): Promise<void> {
        await this.connectionsService.deleteConnection(entity.id);
    }

    private toEntity(connection: TenantWebDavConnectionModel): WebDavConnection {
        return EntityUtilities.resolveFromJson(this.entity, connection);
    }
}