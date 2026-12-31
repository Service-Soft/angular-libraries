# Changelog

## 22.5.1

### Breaking changes
- What the api refuses in `ngx-sessions`, `ngx-identities` and `ngx-two-factor-settings`, and a refused decision of
  `ngx-authorization-consent`, goes to the `ErrorHandler` of the app, like the dialog of
  `@service-soft/ngx-error-handling`, instead of a message in the view. Ending a login or every login, removing a way
  to log in and turning a second factor off are sent from their question, which stays open while the api refuses.
  `failed` of the labels of the sessions and the identities is removed. A redirect the consent page refuses still
  says so in the page.
- The logins of the sessions and the ways to log in are a `ui-list` of `@service-soft/ui` 22.5.1: the name above what
  is known of it.
- `ngx-service-accounts` is a table of `@service-soft/ngx-entity` 22.5.1, which the app installs: each account opens
  in a dialog with its roles, its API keys and its MCP tools, where keys are added and revoked. What the api refuses
  goes to the `ErrorHandler`. Its announcements of a created, saved and deleted account are the snackbar of
  `notifyChanges` of ngx-entity, off by default. The labels `loading`, `loadingFailed`, `failed`, `save`, `created`,
  `changeRoles`, `rolesSaved`, `delete` and `deleted` are removed. Its heading, of `headingLevel`, and its description
  are inside of the table, as its label.

### Features
- `ServiceAccount` and `ServiceAccountEntityService` of `@service-soft/ngx-auth/service-accounts`, for a table of
  service accounts of the app's own.
- The buttons of its forms, like the login or the change of a password, are `--spacing-form-actions` of
  `@service-soft/ui` below their fields, 1.5rem, were 1rem. Requires `@service-soft/ui` 22.5.1.
- The roles and permissions of service accounts and API keys, and the permissions of an authorization consent, are
  chosen in a multi select, searchable for the permissions, instead of chips.
- The labels `logoutTitle`, `logoutMessage` and `logoutCurrentMessage` of the sessions, and `declineTitle`,
  `declineMessage` and `cancel` of the invitation page.

### Fixes
- The buttons that remove an identity, revoke an API key and delete a service account are icons, named like before.
- `ngx-sessions` asks before it ends a single login, saying when it is the one of this browser, which logs it out,
  instead of ending it at once.
- The invitation page asks before it declines the invitation, which can't be accepted afterwards.
- `authInterceptor` sends the requests of server-side rendering on instead of failing each with "NotYetImplemented":
  it read the `baseURI` of the document for every request, which the document of the server doesn't have. It reads it
  only for a DPoP proof, which only a request to the api in the browser gets.

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.
- A new account of `ngx-service-accounts` starts with the role a list of roles offers alone, such as the one role of
  an AI assistant, so an app whose `roles` or `tenantRoles` lists a single role sends it with every new account, unless
  the user takes it out. An app whose single role must not be the default either offers more than one, or leaves it out
  of the config and grants it some other way.

### Features
- `@service-soft/ngx-auth/authorization-consent`: the page where a person grants a client, like an AI assistant
  connecting over MCP, an API key of a service account, for the authorization code grant of zibri 3.4. It offers the
  service accounts that are members of the tenant the user acts in and the permissions of its config, choosing those
  the client asked for, and goes back to the client after allowing or denying, only to an http(s) address on the host
  it named. `AuthorizationConsentComponent`, `AuthorizationConsentService` and `provideAuthorizationConsentConfig`. It
  needs zibri-contract 3.4. Send `Content-Security-Policy: frame-ancestors 'none'` with its route, see the README.
- `ngx-service-accounts` offers the platform roles only when `roles` of the config lists some, and leaves out the line
  of the platform roles of an account that holds none then.

### Fixes
- The label of a tool that writes, `writeTool`, says that a rule of the app may approve its change at once, such as
  one approving the changes of an AI assistant on the work a person gave it.
- A role field of `ngx-service-accounts` that shows alone takes the whole row of its form, and "Change the roles" only
  shows while there are roles to choose from.

## 22.4.0

### Breaking changes
- The peer `zibri-contract` is `^3.3.0`, was `^3.2.0`.
- The login asks the api which login methods it offers, with `GET <apiUrl>/login-methods`, each time it shows. An api
  without the route (404) keeps the login with a password.
- `AcceptInvitationState` has the new state `'withoutPassword'`, and `AuthPaths`, `AcceptInvitationLabels` and
  `LoginLabels` have new keys. Exhaustive switches over the state, and code that builds one of these types completely
  by hand, have to add them; the providers take partial configs as before.

### Features
- Login links: the login offers "Email me a link" next to the password or instead of it, as the api answers, and
  `@service-soft/ngx-auth/login-link` logs in with the link. `AuthService.resolveLoginMethods()`,
  `requestLoginLink(email)` and `loginWithLink(token)`. Too many requests (429) are shown.
- Invitations without a password: `AuthService.acceptInvitationWithoutPassword(token)`, and the state
  `withoutPassword` of `ngx-accept-invitation`, which logs in and continues with the steps of the login.
- `pendingLogin` of `ngx-login`, which continues a login that waits for a step (type `PendingLogin`).
- `@service-soft/ngx-auth/service-accounts`: manages the service accounts of AI assistants and integrations and their
  API keys. Needs the optional peer `@angular/aria`.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).

### Fixes
- After a login by link or by invitation link, an email code is no longer offered or enrolled as the second factor.
- "Forgot password" is hidden while the api takes no password.
