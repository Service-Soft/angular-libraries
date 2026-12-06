# Changelog

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.

## 22.4.0

### Breaking changes
- The peer `zibri-contract` is `^3.3.0`, was `^3.1.0`, like in every library of `@service-soft`.

### Features
- `ErrorResponseUtilities.findMessage(error)`: the message of an error response, its paragraphs one per line, or
  `undefined` when it has none.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
