# Changelog

## 22.4.0

First release.

### Features
- `@service-soft/ngx-approval-requests/api`: `ApprovalRequestService`, to list, propose, approve and reject approval
  requests and count the pending ones, and `provideApprovalRequestsConfig`.
- `@service-soft/ngx-approval-requests/approval-requests`: the list of requests, filtered by status and action.
- `@service-soft/ngx-approval-requests/approval-request`: the review of one request, with its changes, to approve or
  reject it with a note.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
