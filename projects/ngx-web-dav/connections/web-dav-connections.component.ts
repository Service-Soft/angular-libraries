import { booleanAttribute, Component, inject, input, InputSignalWithTransform } from '@angular/core';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { WEB_DAV_CONFIG, WebDavConfig, WebDavConnectionsLabels } from '@service-soft/ngx-web-dav/api';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';

import { WebDavConnection } from './web-dav-connection.entity';
import { WebDavConnectionService } from './web-dav-connection.service';

/**
 * The connections of the tenant to folders of WebDAV servers, like its Nextcloud, at the api of provideWebDavConfig:
 * `<ngx-web-dav-connections canManage />`. A table lists them by name, with the server they reach, the url of their
 * folder and the username they log in with, never their password. With `canManage`, like `web-dav-connections.manage`,
 * the user adds connections in a dialog, which the api adds once it reached the folder with them, changes them in the
 * dialog of their row, where an empty password keeps the stored one, and deletes them after a question. What the api
 * refuses about a value, like a password the server refused, shows at its field; a connection that is still used goes
 * to the ErrorHandler, which names each use. Without it, a row only shows its connection.
 */
@Component({
    selector: 'ngx-web-dav-connections',
    templateUrl: './web-dav-connections.component.html',
    imports: [EmptyStateComponent, EntityTableComponent],
    // here rather than in the root, so it reads with the WebDavConnectionsService of the config of where it is used.
    providers: [WebDavConnectionService],
    host: { class: 'block' }
})
export class WebDavConnectionsComponent {
    private readonly config: WebDavConfig = inject(WEB_DAV_CONFIG);

    /**
     * Whether the user adds, changes and deletes connections, like with `web-dav-connections.manage`. The default comes
     * from provideWebDavConfig.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManage, { transform: booleanAttribute });

    /**
     * The texts of the connections.
     */
    protected readonly labels: WebDavConnectionsLabels = this.config.labels.connections;

    /**
     * Reads, adds, changes and deletes the connections.
     */
    protected readonly service: WebDavConnectionService = inject(WebDavConnectionService);

    /**
     * The columns of the table, the server by its label.
     */
    protected readonly columns: EntityTableColumnInput<WebDavConnection>[] = [
        'name',
        { key: 'kind', value: connection => this.labels.kinds[connection.kind] },
        'url',
        'username'
    ];

    /**
     * What deleting a connection does.
     */
    protected readonly deleteParagraphs: string[] = [this.labels.deleteWarning];

    /**
     * The heading of the dialog of a connection, its name.
     * @param connection - The connection.
     * @returns The heading.
     */
    protected readonly editTitle: (connection: WebDavConnection) => string = connection => connection.name;

    /**
     * The question before a connection is deleted, from its name.
     * @param connection - The connection.
     * @returns The question.
     */
    protected readonly deleteTitle: (connection: WebDavConnection) => string = connection => this.labels.deleteQuestion(connection.name);
}