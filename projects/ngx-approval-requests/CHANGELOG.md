# Changelog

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
