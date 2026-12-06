## MCP loads the live OpenAPI spec itself

- Surfaces: mcp
- Change: `loadOpenApiSpec` fetches an `http://` or `https://` spec with global `fetch` and the configured request timeout, then `@apidevtools/swagger-parser` parses that body. The parser does not download the URL, so a loopback or private API host still loads after the bump from 10 to 13. A file path is still read by the parser. `repairMissingRefs` still runs before dereference.
- Who notices: MCP clients whose API base is localhost, the local container, or the in-cluster API
- Operator steps: none
