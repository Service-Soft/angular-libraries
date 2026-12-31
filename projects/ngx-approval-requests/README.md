# ngx-approval-requests
Lists the approval requests of your api and reviews them: actions that someone without the permission to run them, like an AI assistant, a new employee or an integration, proposed, and that a person approves or rejects before they run. The review shows what the action does, who or what proposed it and why, and every value it would change, before and after. Approving and rejecting are both sent from a question that confirms them, and the review then shows the outcome; a decision the api refuses goes to the `ErrorHandler` of your app.

It reads and decides the requests through the `ApprovalRequestModel`s of [zibri-contract](https://www.npmjs.com/package/zibri-contract), which any api can answer; the approval plugin of [zibri](https://www.npmjs.com/package/zibri) is one that does. It is built on [@service-soft/ui](https://www.npmjs.com/package/@service-soft/ui), shows the changes with [@service-soft/ngx-change-sets](https://www.npmjs.com/package/@service-soft/ngx-change-sets), and is styled with Tailwind CSS.

# Table of Contents
- [ngx-approval-requests](#ngx-approval-requests)
- [Table of Contents](#table-of-contents)
- [Requirements](#requirements)
- [Setup](#setup)
- [The list](#the-list)
- [The review](#the-review)
  - [A second factor](#a-second-factor)
- [The pending count](#the-pending-count)
- [The names of users](#the-names-of-users)
- [The routes of the api](#the-routes-of-the-api)
- [Configuration](#configuration)
  - [Translating](#translating)
- [License](#license)

# Requirements
Angular 22 with the router and `@angular/localize`, which [translates the texts](#translating), and Tailwind CSS 4. The models, like `ApprovalRequestModel` and `ApprovalRequestStatus`, come from [zibri-contract](https://www.npmjs.com/package/zibri-contract). The review shows the values with `@service-soft/ngx-change-sets/changes`, and the messages of the api with `@service-soft/ngx-error-handling/error-response`. The inputs of ui need `@angular/aria`.

```sh
npm install @service-soft/ngx-approval-requests @service-soft/ngx-change-sets @service-soft/ngx-error-handling @service-soft/ui @angular/aria zibri-contract
ng add @angular/localize
```

# Setup
Your Tailwind generates the css. Add the packages to your global stylesheet:

```css
@import "tailwindcss";
@import "@service-soft/ui";
@import "@service-soft/ngx-change-sets";
@import "@service-soft/ngx-approval-requests";
```

Give it the url of the approval request routes of your api, and `HttpClient`, which it sends the requests with. The review takes the id of its request from the route, which `withComponentInputBinding()` hands it:

```ts
// app.config.ts
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';

export const appConfig: ApplicationConfig = {
    providers: [
        provideHttpClient(),
        provideRouter(routes, withComponentInputBinding()),
        provideApprovalRequestsConfig({
            baseUrl: 'https://api.example.com/approval-requests',
            actions: { 'tasks.close': 'Close a task', 'tasks.label': 'Label a task' }
        })
    ]
};
```

```ts
// app.routes.ts
export const routes: Routes = [
    // the list and a review open over it, `requests/:requestId`, as one route, so the list stays while a review opens
    // and closes (import { APPROVAL_REQUESTS_ROUTE } from '@service-soft/ngx-approval-requests/api')
    {
        path: 'approval-requests',
        children: [{
            ...APPROVAL_REQUESTS_ROUTE,
            title: 'Approval requests',
            loadComponent: async () => (await import('@service-soft/ngx-approval-requests/approval-requests')).ApprovalRequestsComponent
        }]
    }
];
```

The list and the review are entry points of their own, so each page loads only its own code. Both read the `ApprovalRequestService` and the config of `@service-soft/ngx-approval-requests/api`.

# The list
```html
<ngx-approval-requests />
```

The requests of the api, the latest proposed first, 10 to a page. It shows the pending requests at first, and filters by status, or, with the `actions` of the config, by action as well. Each request shows its status, what its action is called, when it was proposed and its summary, which links to its review at `<reviewPath>/<id>` below the route of the list, like `/approval-requests/requests/<id>`. With `requestId`, which the router sets from that path with `APPROVAL_REQUESTS_ROUTE` and `withComponentInputBinding()`, the list shows the review in a dialog over it, whose button or escape closes it and goes back to the list, keeping the query params and the fragment of the url. Without that route, like `<ngx-approval-requests [(requestId)]="requestId" />`, closing the dialog sets `requestId` to undefined. The list loads again after each decision.

# The review
```html
<ngx-approval-request requestId="9a0b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d" />
```

The summary of the request is its heading, a `h1`, after the badge of its status, then what its action is called, who or what proposed it, a user, a part of the application or a policy, when, until when it can be decided, and why. Below are the rows the action writes, each with its table, its id or "new" for a row the action creates, and the values it changes, each before and after, like the values of a change set.

While the request is pending, the user writes a note, which is optional, and approves or rejects it. Each asks first, in a dialog whose cancel button has the focus, so nothing is decided by pressing enter. Once the api answered, the review shows the outcome: that the action ran, did not run, or failed with the error of the action, who decided it, when, and the note. The outcome takes the focus, as the buttons are gone.

The api may refuse a decision. Its message then goes to the `ErrorHandler` of the app, like the dialog of [@service-soft/ngx-error-handling](https://www.npmjs.com/package/@service-soft/ngx-error-handling), and the question stays open, so the user decides again or cancels:

| zibri refuses with | When |
|---|---|
| `403` | The user lacks a permission it takes, or approves a request they proposed themselves |
| `401` | The action takes a second factor the approval does not carry, see [a second factor](#a-second-factor) |
| `409` | The request is decided already or expired, or a row it was proposed against changed since, like "The row 0b6d… of task changed since the approval request was proposed. Propose the action again." |

A decision that fails without a message of the api, like without a connection, goes there as well.

## A second factor
An action can take a second factor of the approver, like `require2fa` of an action of zibri. The review sends the approval with `HttpClient`, so whatever asks for a second factor of other requests asks for this one too. With the `authInterceptor` of [@service-soft/ngx-auth](https://www.npmjs.com/package/@service-soft/ngx-auth) and its `secondFactorPrompt`, the user enters the code in a dialog, and the approval is sent once more with it. A user who cancels that sees the message of the api.

# The pending count
`resolvePendingCount()` of the `ApprovalRequestService` loads how many requests wait for a decision. Show it with the [count badge](https://www.npmjs.com/package/@service-soft/ui#count-badge) of `@service-soft/ui`, like on the link to the list in your navigation. `lastDecision` of the service changes with every request the app approves or rejects, so the count loads again after each:

```ts
@Component({
    selector: 'app-approvals-link',
    template: `
        <a ui-link routerLink="/approval-requests">
            Approvals <ui-count-badge [count]="pending.value() ?? 0" [label]="pending.value() + ' pending approvals'" />
        </a>
    `,
    imports: [CountBadgeComponent, LinkComponent, RouterLink]
})
export class ApprovalsLinkComponent {
    private readonly approvalRequestService: ApprovalRequestService = inject(ApprovalRequestService);

    protected readonly pending: ResourceRef<number | undefined> = resource({
        params: () => this.approvalRequestService.lastDecision(),
        loader: async () => await this.approvalRequestService.resolvePendingCount()
    });
}
```

In the navbar of [@service-soft/ngx-navigation](https://www.npmjs.com/package/@service-soft/ngx-navigation), such a component is an element of the type `custom`.

# The names of users
Who proposed or decided a request is the id of a user, the name of the part of the application that proposed it, or the name of a policy. The review shows it as it is, followed by what it is, like "task-cleanup (System)". To show the name of a user instead of the id, extend the `ApprovalRequestService` and provide yours in its place:

```ts
@Injectable()
export class AppApprovalRequestService extends ApprovalRequestService {
    private readonly userService: UserService = inject(UserService);

    override async resolveActorName(name: string, kind: ApprovalActorKind): Promise<string> {
        return kind === ApprovalActorKind.USER ? (await this.userService.resolveUser(name)).displayName : name;
    }
}

// app.config.ts, or the providers of a route
providers: [
    provideApprovalRequestsConfig({ baseUrl: 'https://api.example.com/approval-requests' }),
    { provide: ApprovalRequestService, useClass: AppApprovalRequestService }
]
```

The service reads the config of the injector it is created in. `provideApprovalRequestsConfig` provides the `ApprovalRequestService` there, so provide yours after it, in the same providers, with `useClass`.

# The routes of the api
The `ApprovalRequestService` sends these requests below the `baseUrl`, as the `ApprovalRequestController` of the approval plugin of zibri answers them:

| Request | Answers |
|---|---|
| `GET /?page&limit&status&action` | a `PaginationResult<ApprovalRequestModel>`, the latest proposed first |
| `POST /` with a `NewApprovalRequestModel`, `{ action, input, reason }` | the `ApprovalRequestDetailsModel` proposed, by `propose` of the service, which the views don't send themselves |
| `GET /:id` | its `ApprovalRequestDetailsModel`, the request and its decision or null |
| `POST /:id/approve` with an `ApprovalDecisionInputModel`, `{ note }` | its `ApprovalRequestDetailsModel` after approving |
| `POST /:id/reject` with an `ApprovalDecisionInputModel` | its `ApprovalRequestDetailsModel` after rejecting |

Change the paths of deciding with `paths: { approve, reject }` of the config. The dates of the models arrive as the strings of json, and the service answers them as `Date`, as the models declare them. The user reading the list and the review needs `approval-requests.read` of zibri, and deciding a request `approval-requests.decide` and the `permission` of its action. Every route answers the requests of the active tenant, which the `authInterceptor` of ngx-auth sends.

# Configuration
`provideApprovalRequestsConfig` sets the `baseUrl` and the defaults of the list and the review, for the whole app, or for a part of it when you add it to the providers of a component or route. It provides the `ApprovalRequestService` there as well, which reads it, so the list and the review of that part load from its `baseUrl`. Values you leave out keep the ones of the parent, labels and dialog texts included:

| Option | Default |
|---|---|
| `baseUrl` | required — the url of the approval request routes of your api |
| `paths` | `{ approve: 'approve', reject: 'reject' }` — the paths below a request that decide it |
| `pageSize` | `10` — how many requests a page of the list has, at most 100 |
| `dateFormat` | `undefined` — the dates of a request in the language of the app's `LOCALE_ID`, like `11/24/2026, 09:30 AM` in `en-US` and `24.11.2026, 09:30` in `de`; a fixed format, like `'dd.MM.yyyy HH:mm'`, in the format of Angular's `DatePipe` |
| `actions` | `{}` — what the actions of your app are called, by their name; the list filters by them, and both show what an action is called instead of its name |
| `reviewPath` | `'requests'` — the path below the route of the list a request links to with its id after it, which opens its review in a dialog over the list; a single segment without a slash, which development builds check |
| `headingLevel` | `1` — the level of the heading of the review; its sections are headed one level below |
| `statusColors` | pending `primary`, approved `success`, rejected and expired `neutral`, failed `error` — the color of the badge of each status |
| `labels` | the English texts of the list and the review, to translate them |
| `approveConfirmDialogData`, `rejectConfirmDialogData` | the title, text and buttons of the questions before deciding |

The values of the changes, like the format of their dates, are those of `provideChangesConfig` of `@service-soft/ngx-change-sets/changes`.

## Translating
The default texts are `$localize` with an id of their own, like `@@ngx-approval-requests.api.approve`, so `ng extract-i18n` puts them into the messages of your app, and you translate them like its own texts. The library needs `@angular/localize` for that, `ng add @angular/localize`, also in an app of one language. A build with `localize` fills the texts in, so no part of `@angular/localize` reaches the browser. The defaults are made once the config is injected, so translations an app loads at runtime with `loadTranslations` apply as well. A text of `provideApprovalRequestsConfig` replaces the default in every language. So translate a default in your messages, and change it in the config only to say something else: a default the config replaces stays in your messages, though nothing shows it.

German ships with the library: `locale/messages.de.xlf` of the package is an XLIFF 1.2 file with a German target for each of its texts, and its `package.json` names it in `"translations": { "de": "./locale/messages.de.xlf" }`. A merge of the translations of an app's dependencies reads that field and fills these targets into the German messages of the app, so German needs no translation of your own. Only the texts your app uses end up there, since its `ng extract-i18n` decides which units its messages have. Other languages you translate in your messages.

# License
MIT.
