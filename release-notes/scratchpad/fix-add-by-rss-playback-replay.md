## Add by RSS playback replay accepts the hash and resource data together

- Surfaces: api
- Change: `POST /queue/{id}/playback-events/replay` accepts an Add by RSS event that sends `add_by_rss_hash_id`, `add_by_rss_resource_data`, or both. Those fields stay exclusive of item, clip, and soundbite ids. A phone that already queued both fields can sync that listening after this API is deployed. The queue write path is unchanged: when resource data is present, the stored hash is still computed from that payload.
- Who notices: signed-in listeners whose Add by RSS playback replay was rejected, including other events packed in the same batch
- Operator steps: none
