## Taste Profile on the membership comparison

- Surfaces: web, mobile, api
- Change: The Free vs Premium comparison lists Taste Profile immediately after Notifications.
  Free and Premium are both checked, because Trial already keeps a Taste Profile and receives
  recommendations. English label is "Taste Profile". Spanish, French, and Greek reuse the
  existing Taste Profile titles.
- Who notices: people comparing Free and Premium on the web membership page and in the mobile app
- Operator steps: none

## Trial taste rows stay out of shared similarity

- Surfaces: api, workers, k8s
- Change: Show similarity counts only taste rows whose listener is a current Premium member with
  stats tracking on. The recommendations job writes `influences_shared_taste` on
  `stats_taste_profile` from that membership, and stamps `influence_updated_at` only when the
  flag changes. Trial rows, including a forced track-stats override, stay out of the graph.
  A Trial listener still receives recommendations from the paid graph. Popularity was already
  limited to paid listens. App migration `0028_stats_taste_profile_shared_influence.sql`.
- Who notices: recommendations for other listeners no longer move because of Trial listening.
  After a Trial account becomes Premium, their listening starts influencing similarity on the
  next recommendations run.
- Operator steps: apply the app migration before the API that expects
  `0028_stats_taste_profile_shared_influence.sql`. The first recommendations refresh after the
  migration rewrites similarity, because every paid row's flag changes from false to true.
