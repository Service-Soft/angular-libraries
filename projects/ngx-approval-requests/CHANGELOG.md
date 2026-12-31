# Changelog

## 22.5.1

### Breaking changes
- `provideApprovalRequestsConfig` provides the `ApprovalRequestService` as well, so the list and the review use the
  config of the injector it is in, like a route, where they used the one of the application before. An app that extends
  the service provides its own after the config, in the same providers, with
  `{ provide: ApprovalRequestService, useClass: AppApprovalRequestService }`: a `useExisting` of a service of the root
  reads the config of the root.
- The button that closes the review of a request is an icon, named like before.
- `@fortawesome/free-solid-svg-icons` is a peer dependency, for the icons of buttons, which `@service-soft/ui` has as
  well.
- A decision the api refuses goes to the `ErrorHandler` of the app, like the dialog of
  `@service-soft/ngx-error-handling`, instead of a message in the review. The decision is sent from the question that
  confirms it, which stays open while the api refuses. `decisionFailed` of the labels is removed.

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.
- The list opens the review of a request in a dialog over it, at `<list>/<reviewPath>/<requestId>`, in place of a page
  of its own. `reviewPath` is the path below the route of the list now, `'requests'` by default, a single segment
  without a slash, which development builds check, where it was the route of the review page: an app that set it sets
  it to the path below the list, or leaves it out. The route of the list
  spreads `APPROVAL_REQUESTS_ROUTE` of `@service-soft/ngx-approval-requests/api`, which matches the list with and
  without a review by `reviewPath`, so the list stays while a review opens and closes. See the README.

### Features
- `@service-soft/ngx-approval-requests/approval-requests`: `requestId` shows the review in a dialog, which its button
  or escape closes, going back to the list with the query params and the fragment of the url. Without
  `APPROVAL_REQUESTS_ROUTE`, closing it sets `requestId`, a model, to undefined, for `[(requestId)]`. The list loads
  again after each decision of the app.
- `@service-soft/ngx-approval-requests/approval-request`: what is projected into it shows beside its heading, like a
  button closing the dialog it is in, also while the request loads or when it couldn't be loaded.

## 22.4.0

First release.

### Features
- `@service-soft/ngx-approval-requests/api`: `ApprovalRequestService`, to list, propose, approve and reject approval
  requests and count the pending ones, and `provideApprovalRequestsConfig`.
- `@service-soft/ngx-approval-requests/approval-requests`: the list of requests, filtered by status and action.
- `@service-soft/ngx-approval-requests/approval-request`: the review of one request, with its changes, to approve or
  reject it with a note.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
