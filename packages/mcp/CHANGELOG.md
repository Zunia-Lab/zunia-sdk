# @zunialab/mcp

## 0.1.2

### Patch Changes

- Published from GitHub Actions through npm trusted publishing, with a provenance attestation that ties the tarball to this repository's release workflow. No code change.
- Updated dependencies
  - @zunialab/sdk-core@0.2.1
  - @zunialab/interchain@0.1.3

## 0.1.1

### Patch Changes

- Runs on the current MCP SDK: `@modelcontextprotocol/server` 2.6.0 and `@modelcontextprotocol/node` 2.1.3 (were 2.3.1 and 2.1.1).
- eb9233a: `get_sdk_packages` no longer lists packages the docs only name in build steps (`@zunialab/ui`, `@zunialab/tokens`) as "not on npm yet": a package outside the published set is listed once it is on npm.
- 1e945bf: `get_sdk_packages` also reads the Flutter package `zunia_sdk` live from pub.dev (latest version, publish date, Dart and Flutter constraints, install command), and the Flutter integration guide lists it.
- Updated dependencies [32674f6]
- Updated dependencies [bd82bd4]
  - @zunialab/sdk-core@0.2.0
  - @zunialab/interchain@0.1.2

## 0.1.0

First release: an MCP server over stdio and Streamable HTTP.

- Docs tools: `search_docs`, `get_doc`, `list_docs`, `list_integrations`, `get_integration_guide`, read from the published `docs-index.json`.
- `get_sdk_packages` and the guides read versions from npm when asked.
- `get_chain` and `check_address` use the Zunia chain registry.
- `explain_error`, `verify_sign_in`, `ibc_denom` and `build_forward_memo` run `@zunialab/sdk-core` and `@zunialab/interchain`.
- Docs pages as resources, and the `integrate_zunia` prompt.
