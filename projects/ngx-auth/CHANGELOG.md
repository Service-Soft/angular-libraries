# Changelog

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
