# ngx-backup
The storage a tenant keeps its backups on: a list of it, and with the permission for it, adding storage, which the api adds once it wrote a small file to it, changing it and its secret, which is never shown again, and removing it after a question that says what happens to the backups on it. A bucket of an S3 compatible storage, an SFTP server, and a folder of a WebDAV server or a Nextcloud, reached through the WebDAV connections of [@service-soft/ngx-web-dav](https://www.npmjs.com/package/@service-soft/ngx-web-dav), each with the fields of its kind. What the api refuses, like a secret the storage refused or backups still stored on it, shows its message.

It reads and writes through the models of [zibri-contract](https://www.npmjs.com/package/zibri-contract), like `TenantBackupTransportModel`, `NewTenantBackupTransportModel` and `TenantS3TransportSettingsModel`, which any api can answer; the backup transport routes of [zibri](https://www.npmjs.com/package/zibri) are one that does. It is a table of [@service-soft/ngx-entity](https://www.npmjs.com/package/@service-soft/ngx-entity) on [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui), hands what the api refuses to the `ErrorHandler` of the app, like the dialog of [@service-soft/ngx-error-handling](https://www.npmjs.com/package/@service-soft/ngx-error-handling), and is styled with Tailwind CSS.

# Table of Contents
- [ngx-backup](#ngx-backup)
- [Table of Contents](#table-of-contents)
- [Requirements](#requirements)
- [Setup](#setup)
- [The storage of the backups](#the-storage-of-the-backups)
  - [The kinds of storage](#the-kinds-of-storage)
  - [A kind of your own](#a-kind-of-your-own)
- [The routes of the api](#the-routes-of-the-api)
- [The service](#the-service)
- [Configuration](#configuration)
  - [Translating](#translating)
- [License](#license)

# Requirements
Angular 22 with `@angular/localize`, which [translates the texts](#translating), and Tailwind CSS 4. The inputs of ui need `@angular/aria`:

```sh
npm install @service-soft/ngx-backup @service-soft/ngx-web-dav @service-soft/ngx-entity @service-soft/ui @angular/aria zibri-contract
ng add @angular/localize
```

# Setup
Your Tailwind generates the css. Add the packages to your global stylesheet:

```css
@import "tailwindcss";
@import "@service-soft/ui";
@import "@service-soft/ngx-backup";
```

Give it the url of the backup transport routes of your api, and `HttpClient`, which it sends the requests with. A folder of a WebDAV server or a Nextcloud is reached through a WebDAV connection of the tenant, so an app that offers those kinds gives the url of the WebDAV connection routes as well, with `provideWebDavConfig` of `@service-soft/ngx-web-dav/api`:

```ts
// app.config.ts
import { provideHttpClient } from '@angular/common/http';
import { provideBackupConfig } from '@service-soft/ngx-backup/api';
import { provideWebDavConfig } from '@service-soft/ngx-web-dav/api';

export const appConfig: ApplicationConfig = {
    providers: [
        provideHttpClient(),
        provideBackupConfig({ baseUrl: 'https://api.example.com/backup-transports' }),
        provideWebDavConfig({ baseUrl: 'https://api.example.com/web-dav-connections' })
    ]
};
```

```ts
// app.routes.ts
export const routes: Routes = [
    { path: 'settings/backups', loadComponent: async () => (await import('@service-soft/ngx-backup/tenant-transports')).TenantTransportsComponent }
];
```

The view is an entry point of its own, so only its page loads its code: `@service-soft/ngx-backup/tenant-transports`. It reads the service and the config of `@service-soft/ngx-backup/api`.

# The storage of the backups
```html
<ngx-backup-tenant-transports [canManage]="mayManageBackups" />
```

A table of `@service-soft/ngx-entity`, whose label is the heading of the view, lists the storage of the tenant by name, each with its kind and where it keeps the backups in one line: the host, the bucket and its folder of a bucket, the login, host, port and folder of an SFTP server, and the connection and the folder of a WebDAV server or a Nextcloud. Its dialog shows all of its settings. The api never answers a secret, so none shows.

| Input | Values | What it shows |
|---|---|---|
| `canManage` | `boolean` | The dialogs that add, change and remove storage, like with `backup-transports.manage`. `canManage` of the config by default, `false` |

With `canManage` a dialog adds storage: its name, like `Office bucket`, its kind, which the user chooses as nothing is chosen at first, and the settings and the login of that kind. Only the kinds the api offers, `GET /kinds`, that the view knows can be chosen, and a folder of a WebDAV server or a Nextcloud only in an app that gives the url of the WebDAV connections. Without any, the button that adds storage doesn't show. The api tests the storage first, which may take a moment, and adds it once it wrote a small file to it and deleted it again; otherwise the dialog stays as it was, and the `ErrorHandler` gets why, like a bucket that refused the access key or an SFTP server that isn't reached.

The dialog of a storage changes its name and its settings, and sends only what changed. Its kind never changes. Its secret, like the secret access key of a bucket or the password of an SFTP server, starts empty, as the view never knows it: left empty, the storage keeps the one it has, and an SFTP server keeps the login it has until the user chooses another. Changed settings or a new secret are tested again. While backups are stored on it, its settings can't change, as the backups would be lost with them, and the api refuses with the backups it names; its name and its secret can always change.

Removing storage asks first, and says what happens: the app forgets the storage and its secret, and what is stored on it stays there. While backups are stored on it, the api refuses, and the `ErrorHandler` gets the backups it names, which are deleted first. `BackupTransport` and `BackupTransportEntityService` are exported for a table of your own: add the service to the `providers` of your component, as it isn't provided in the root.

## The kinds of storage
| Kind | Settings | Secret |
|---|---|---|
| `s3`, an S3 bucket | Endpoint, bucket, region, the folder in the bucket, where the requests name the bucket, the access key ID | The secret access key |
| `sftp`, an SFTP server | Host, port, username, the folder on the server, the fingerprint of the host key | A password, or a private key with its passphrase if it has one |
| `web-dav`, a folder of a WebDAV server | One of the WebDAV connections to a WebDAV server, the folder below it | None: it logs in with the password of the connection |
| `nextcloud`, a folder of a Nextcloud | One of the WebDAV connections to a Nextcloud, the folder below it, the users and the groups of the Nextcloud it is shared with to read | None: it logs in with the password of the connection |

The connections are those of `WebDavConnectionsService` of `@service-soft/ngx-web-dav/api`, of the server the kind reaches; a connection added in the connections view of ngx-web-dav shows right away. A user who may not list the connections sees a connection by its id.

## A kind of your own
The api is the same for every kind: settings and a secret, which the api checks against the models of the kind. Storage of a kind the view doesn't know shows its name and its settings as they are, and only its name changes here; it can't be added here. Write the form of your kind against `BackupTransportsService`, and offer it next to the view.

# The routes of the api
Below the `baseUrl`, each with the tenant permission it needs. Errors are the `ErrorResponseBody` of zibri-contract.

| Route | Does | Permission |
|---|---|---|
| `GET /` | The storage of the tenant, `TenantBackupTransportModel[]` by name, without secrets | `backup-transports.read` |
| `GET /kinds` | The kinds the tenant may add, `TenantBackupTransportKindModel[]` | `backup-transports.read` |
| `POST /` | Adds a `NewTenantBackupTransportModel` once a small file was written to it and deleted again, and answers the `TenantBackupTransportModel`; `400` with the reason in the `message` of the error when the test failed, `409` for a name that is taken | `backup-transports.manage` |
| `PATCH /:transportId` | Changes storage by a `TenantBackupTransportChangeModel` and answers it; changed settings or a new secret are tested like above, and changed settings are refused with `409` while backups are stored on it | `backup-transports.manage` |
| `DELETE /:transportId` | Removes storage, `204`, and leaves what is stored on it there; `409` while backups are stored on it, which the error names | `backup-transports.manage` |

The settings of the kinds are `TenantS3TransportSettingsModel`, `TenantSftpTransportSettingsModel`, `TenantWebDavTransportSettingsModel` and `TenantNextcloudTransportSettingsModel`, the secrets `TenantS3TransportSecretModel` and `TenantSftpTransportSecretModel`, the names of the kinds `ZIBRI_BACKUP_TRANSPORT_KINDS`, the lengths the routes take at most `ZIBRI_BACKUP_TRANSPORT_LIMITS` and the permissions `ZIBRI_BACKUP_TRANSPORT_PERMISSIONS`, all of zibri-contract.

# The service
`BackupTransportsService` of `@service-soft/ngx-backup/api` sends the routes for your own views: `resolveTransports()`, `resolveKinds()`, `createTransport(transport)`, `updateTransport(transportId, change)` and `deleteTransport(transportId)`. Each rejects with the `HttpErrorResponse` of a refused request.

# Configuration
```ts
provideBackupConfig({
    baseUrl: 'https://api.example.com/backup-transports',
    canManage: true,
    headingLevel: 1
})
```

| Value | What it is | Default |
|---|---|---|
| `baseUrl` | The url of the backup transport routes of your api | required |
| `canManage` | See [the storage of the backups](#the-storage-of-the-backups) | `false` |
| `headingLevel` | The level of the heading of the view, the label of its table | `2` |
| `labels` | The texts, by view: `tenantTransports` | English, German ships with it |

Provide it in the application config, or in a route for only that part of your app, beside `provideWebDavConfig`. It provides the `BackupTransportsService` there as well, which reads it, so the views of that part load from its url. Values you leave out are taken from the parent injector.

## Translating
Every text is `$localize`. German ships with the library: `locale/messages.de.xlf` of the package has a German target for each, and its `package.json` names it in `"translations"`, so a merge of the translations of an app's dependencies fills them in. Change a text with the `labels` of `provideBackupConfig`, like `{ labels: { tenantTransports: { transports: 'Backups' } } }`. `kinds` names each kind in words and is replaced as a whole, so a kind of your own gets a name by listing it beside those of zibri-contract.

# License
MIT
