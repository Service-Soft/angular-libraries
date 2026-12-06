# Changelog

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
