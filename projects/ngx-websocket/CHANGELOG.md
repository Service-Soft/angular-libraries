# Changelog

## 22.4.0

First release.

### Features
- `@service-soft/ngx-websocket/websocket`: `WebsocketService`, which connects with the login and the tenant, reconnects
  and replays what it missed, offers events as observables and signals and sends messages that wait for their answer,
  with `provideWebsocketConfig` and the socket.io client `createSocketIoClient`.
