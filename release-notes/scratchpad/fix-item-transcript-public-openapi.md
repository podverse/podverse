## Item transcript read is a public OpenAPI operation

- Surfaces: api
- Change: `GET /item-transcript/{item_id_text}` is documented as a public read (`security: []`).
  The route already mounts no auth middleware. A unit test checks that this operation's
  declared security stays in step with that middleware. Other operations, and private or Add
  by RSS transcript access, are unchanged.
- Who notices: anyone reading or generating a client from the API docs. An unauthenticated
  transcript read was already allowed.
- Operator steps: none
