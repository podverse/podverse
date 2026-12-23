## Channel available download formats

- Surfaces: api, mobile, database
- Change: The channel row now stores `available_download_formats`, a JSONB listing of distinct progressive download formats from current items that offer more than one format. Parsing recomputes it on every successful parse, so removed enclosures and dropped items leave the listing. Channel DTOs and OpenAPI expose the listing. The mobile Download Format setting and picker use the channel listing instead of the locally stored item page, and Add by RSS mapped feeds carry the same listing with enclosure bitrate, height, title, extension, and default metadata preserved for downloads.
- Who notices: Listeners whose channel has multi-format items beyond the locally cached item page now see the Download Format setting and its full option list; single-format channels still hide it.
- Operator steps: Run the migration and deploy the API/parser; existing channel rows populate on their next successful parse.
