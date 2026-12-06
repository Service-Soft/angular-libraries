# ngx-web-dav
The connections of a tenant to folders of WebDAV servers, like its Nextcloud, which features of your api read and write files and calendars through: a list of them, and with the permission for it, adding one, which the api adds once it reached the folder with it, changing it, setting its password, which is never shown again, and deleting it. Beside them, the files the file mirror of your api didn't write into their folder, for a conflict, which the user overwrites with the last version or stops mirroring, and the link a Nextcloud shares a file or a folder by, which the user copies and revokes. What the api refuses, like a password the server refused or a connection that something still uses, shows its message.

It reads and writes through the models of [zibri-contract](https://www.npmjs.com/package/zibri-contract), like `TenantWebDavConnectionModel`, `NewTenantWebDavConnectionModel`, `MirroredFileModel` and `FileMirrorShareLinkModel`, which any api can answer; the WebDAV connections and the file mirror of [zibri](https://www.npmjs.com/package/zibri) are one that does. It is built on [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui), shows the messages of the api with [@service-soft/ngx-error-handling](https://www.npmjs.com/package/@service-soft/ngx-error-handling), and is styled with Tailwind CSS.

# Table of Contents
- [ngx-web-dav](#ngx-web-dav)
- [Table of Contents](#table-of-contents)
- [Requirements](#requirements)
- [Setup](#setup)
- [The connections](#the-connections)
- [The conflicts](#the-conflicts)
- [The share link](#the-share-link)
- [The routes of the api](#the-routes-of-the-api)
  - [The connections](#the-connections-1)
  - [The file mirror](#the-file-mirror)
- [The services](#the-services)
- [Configuration](#configuration)
  - [Translating](#translating)
- [License](#license)

# Requirements
Angular 22 with `@angular/localize`, which [translates the texts](#translating), and Tailwind CSS 4. The inputs of ui need `@angular/aria`:

```sh
npm install @service-soft/ngx-web-dav @service-soft/ngx-error-handling @service-soft/ui @angular/aria zibri-contract
ng add @angular/localize
```

# Setup
Your Tailwind generates the css. Add the packages to your global stylesheet:

```css
@import "tailwindcss";
@import "@service-soft/ui";
@import "@service-soft/ngx-web-dav";
```

Give it the urls of the WebDAV connection routes and the file mirror routes of your api, and `HttpClient`, which it sends the requests with. An app without the file mirror leaves out `fileMirrorBaseUrl`:

```ts
// app.config.ts
import { provideHttpClient } from '@angular/common/http';
import { provideWebDavConfig } from '@service-soft/ngx-web-dav/api';

export const appConfig: ApplicationConfig = {
    providers: [
        provideHttpClient(),
        provideWebDavConfig({
            baseUrl: 'https://api.example.com/web-dav-connections',
            fileMirrorBaseUrl: 'https://api.example.com/file-mirror'
        })
    ]
};
```

```ts
// app.routes.ts
export const routes: Routes = [
    { path: 'settings/web-dav', loadComponent: async () => (await import('@service-soft/ngx-web-dav/connections')).WebDavConnectionsComponent },
    { path: 'settings/file-mirror', loadComponent: async () => (await import('@service-soft/ngx-web-dav/conflicts')).FileMirrorConflictsComponent }
];
```

Each view is an entry point of its own, so only its page loads its code: `@service-soft/ngx-web-dav/connections`, `@service-soft/ngx-web-dav/conflicts` and `@service-soft/ngx-web-dav/share-link`. They read the services and the config of `@service-soft/ngx-web-dav/api`.

# The connections
```html
<ngx-web-dav-connections [canManage]="mayManage" />
```

The connections of the tenant by name, each with the server it reaches, a WebDAV server or a Nextcloud, the url of its folder and the username it logs in with. The api never answers a password, so none shows.

| Input | Values | What it shows |
|---|---|---|
| `canManage` | `boolean` | The forms that add, change and delete connections, like with `web-dav-connections.manage`. `canManage` of the config by default, `false` |

With `canManage` a form adds a connection: its name, like `Nextcloud`, the server it reaches, which the user chooses as nothing is chosen at first, the url of the folder every path is relative to, like `https://cloud.example.com/remote.php/dav/`, the username and the password, like an app password of Nextcloud. Once Nextcloud is chosen, the hint of the url says that it is below `/remote.php/dav/` of the Nextcloud. The api tests the connection first, which may take a moment, and adds it once it reached the folder; otherwise the form stays as it was and shows why, like a url that isn't https, the url of a Nextcloud that isn't below `/remote.php/dav/` or a password the server refused. The form of a connection changes its name, server, url and username, and sends only what changed; a changed server, url or username is tested again. Its password is changed in a form of its own, which starts empty, as the view never knows the password. Deleting a connection asks first; while something uses it, like the calendar of the due dates of a project, the api refuses, and the view shows each use the api names.

Screen readers hear what changed. A form takes the focus as it opens, and gives it back to the button that opened it as it closes.

# The conflicts
```html
<ngx-web-dav-conflicts [canManage]="mayManageFileMirror" />
```

The files the file mirror didn't write into their folder, the latest conflict first, a page at a time. Each shows where it was mirrored to, where it is now when somebody moved it on a Nextcloud, the conflict in words, when it was found and what the file is of: its `sourceType` and `sourceId`, like `invoice 7f3c…`, or the text the loader of its source type in `sourceLabelLoaders` loads, like `Invoice 2026-041`. A loader is run in the injection context of the view, once per source of a file that shows, which the view keeps while it shows, also when the conflicts load again, so it can inject the service it reads with; one that fails goes to the `ErrorHandler`, and its file shows its type and id:

```ts
provideWebDavConfig({
    fileMirrorBaseUrl: 'https://api.example.com/file-mirror',
    sourceLabelLoaders: { invoice: async invoiceId => `Invoice ${(await inject(InvoiceService).resolveById(invoiceId)).number}` }
})
```

| Input | Values | What it shows |
|---|---|---|
| `canManage` | `boolean` | The buttons that resolve a conflict, like with `file-mirror.manage`. `canManageFileMirror` of the config by default, `false` |

With `canManage` each file has two buttons, each of which asks first and says what happens:

| Button | What happens |
|---|---|
| Overwrite with our version | The last version mirrored replaces the file where it is now, or is put back where it was mirrored to when it is gone. What somebody changed in the file is replaced |
| Stop mirroring | The file stays in the folder as it is and is no longer mirrored. A later version mirrored to its path is a new file, which the api writes only where nothing is |

A resolved file leaves the list, and the focus moves to the next one. What the api refuses, like a server that can't be reached, shows its message, and the file stays.

# The share link
```html
<ngx-web-dav-share-link [connectionId]="nextcloud.id" path="files/agency/Customers/Ada Lovelace" expiresOn="2027-01-31" />
```

The link a Nextcloud shares a file or a folder by, to read. A button asks the api for it, which answers the link it created for the path before, or a new one, and then shows it with a button that copies it and one that revokes it, after asking. Show it to users with `file-mirror.manage`, which its requests need.

| Input | Values | What it is |
|---|---|---|
| `connectionId` | `string` | The id of the connection to the Nextcloud. Required |
| `path` | `string` | The path of the file or the folder, relative to the url of the connection. For a mirrored file, the path it was mirrored to. Required |
| `password` | `string` | The password a link created asks for. None by default |
| `expiresOn` | `string`, like `'2027-01-31'` | The day a link created expires at the end of. Never by default |

What the api refuses, like a connection that is not to a Nextcloud or a path that holds nothing, shows its message. A browser that doesn't copy, like on plain http, says so, and the link stays to select.

# The routes of the api
Errors are the `ErrorResponseBody` of zibri-contract.

## The connections
Below the `baseUrl`, each with the tenant permission it needs:

| Route | Does | Permission |
|---|---|---|
| `GET /` | The connections of the tenant, `TenantWebDavConnectionModel[]` by name | `web-dav-connections.read` |
| `POST /` | Adds a `NewTenantWebDavConnectionModel`, its `kind` required, once a `PROPFIND` of its url succeeded, and answers the `TenantWebDavConnectionModel`; `400` with the reason in the `message` of the error when the test failed, `409` for a name that is taken | `web-dav-connections.manage` |
| `PATCH /:connectionId` | Changes a connection by a `TenantWebDavConnectionChangeModel` and answers it; a changed kind, url, username or password is tested like above | `web-dav-connections.manage` |
| `DELETE /:connectionId` | Deletes a connection, `204`, and leaves what was written through it on the server; `409` while it is used, with each use in the `paragraphs` of the error | `web-dav-connections.manage` |

The lengths the routes take at most are `ZIBRI_WEB_DAV_CONNECTION_LIMITS`, which the form keeps to, the kinds `WebDavConnectionKind` and the permissions `ZIBRI_WEB_DAV_PERMISSIONS`, all of zibri-contract.

## The file mirror
Below the `fileMirrorBaseUrl`, each with the tenant permission it needs:

| Route | Does | Permission |
|---|---|---|
| `GET /conflicts?page=1&limit=20` | A page of the mirrored files of the tenant in conflict, the latest first, a `PaginationResult` of `MirroredFileModel` | `file-mirror.read` |
| `POST /conflicts/:mirroredFileId/resolution` | Resolves a conflict by a `MirroredFileConflictResolutionInputModel`, `OVERWRITE` or `STOP_MIRRORING`, `204`; `400` for a file without a conflict, `503` while the server can't be reached | `file-mirror.manage` |
| `POST /share-links` | The link of a path by a `FileMirrorShareLinkInputModel`, created where there is none, a `FileMirrorShareLinkModel`; `400` for a connection that is not to a Nextcloud, `404` for a path that holds nothing | `file-mirror.manage` |
| `DELETE /share-links?connectionId=...&path=...` | Revokes the link of a path, `204` | `file-mirror.manage` |

The resolutions are `MirroredFileConflictResolution`, the conflicts `MirroredFileConflict`, the limits `ZIBRI_FILE_MIRROR_LIMITS` and the permissions `ZIBRI_FILE_MIRROR_PERMISSIONS`, all of zibri-contract.

# The services
`WebDavConnectionsService` of `@service-soft/ngx-web-dav/api` sends the routes of the connections for your own views: `resolveConnections()`, `createConnection(connection)`, `updateConnection(connectionId, change)` and `deleteConnection(connectionId)`. Each rejects with the `HttpErrorResponse` of a refused request. Its `revision` signal counts the changes it made, so a view that lists connections, like a select of them, loads again after each by reading it in the params of its resource:

```ts
private readonly connectionsService: WebDavConnectionsService = inject(WebDavConnectionsService);

protected readonly connections: ResourceRef<TenantWebDavConnectionModel[] | undefined> = resource({
    params: () => this.connectionsService.revision(),
    loader: async () => await this.connectionsService.resolveConnections()
});
```

`FileMirrorService` sends the routes of the file mirror: `resolveConflictPage(page, limit)`, with the dates as `Date`, `resolveConflict(mirroredFileId, resolution)`, `resolveShareLink(input)` and `revokeShareLink(connectionId, path)`, each rejecting like above.

# Configuration
```ts
provideWebDavConfig({
    baseUrl: 'https://api.example.com/web-dav-connections',
    fileMirrorBaseUrl: 'https://api.example.com/file-mirror',
    canManage: true,
    canManageFileMirror: true,
    headingLevel: 1
})
```

| Value | What it is | Default |
|---|---|---|
| `baseUrl` | The url of the WebDAV connection routes of your api | required for the connections |
| `fileMirrorBaseUrl` | The url of the file mirror routes of your api | required for the conflicts and the share link |
| `canManage` | See [the connections](#the-connections) | `false` |
| `canManageFileMirror` | See [the conflicts](#the-conflicts) | `false` |
| `conflictsPageSize` | How many conflicts a page shows | `20` |
| `sourceLabelLoaders` | What a file in conflict is of, a `FileMirrorSourceLabelLoader` by its `sourceType`, see [the conflicts](#the-conflicts) | `{}` |
| `dateTimeFormat` | How the moment a conflict was found shows, as the options of `Intl.DateTimeFormat` in the `LOCALE_ID` of the app | a medium date and a short time |
| `dateFormat` | How the day a link expires on shows | a medium date |
| `headingLevel` | The level of the heading of a view, the connections, the files and the form one below | `2` |
| `labels` | The texts, by view: `connections`, `conflicts` and `shareLink` | English, German ships with it |

Provide it in the application config, or in a route for only that part of your app. Values you leave out are taken from the parent injector.

## Translating
Every text is `$localize`. German ships with the library: `locale/messages.de.xlf` of the package has a German target for each, and its `package.json` names it in `"translations"`, so a merge of the translations of an app's dependencies fills them in. Change a text with the `labels` of `provideWebDavConfig`, like `{ labels: { connections: { connections: 'Cloud storage' } } }`.

# License
MIT
