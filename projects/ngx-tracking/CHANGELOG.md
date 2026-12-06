# Changelog

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.

## 22.4.0

### Breaking changes
- `ConsentConfig` has the new key `askExcept`. Code that builds a complete `ConsentConfig` by hand has to add it; the
  provider takes a partial config as before.

### Features
- `@service-soft/ngx-tracking/analytics`: `provideAnalytics({ url })` and `AnalyticsService`, which send page views and
  events to an api of the analytics models of zibri-contract 3.3. Page views need no consent; visits and visitors are
  only linked with it. Needs the optional peer `zibri-contract` ^3.3.0.
- `askExcept` of the consent config: pages on which `askOn` never opens the dialog.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).

### Fixes
- Expired consent choices turn off every tracking that needs consent and are deleted, so the user is asked again,
  instead of the trackings staying on until then.
