-- Which taste rows may shape another listener's show similarity. Existing rows start
-- out of the graph. The recommendations job sets the flag from the current membership
-- and stamps influence_updated_at only when the flag changes.

ALTER TABLE public.stats_taste_profile
  ADD COLUMN influences_shared_taste boolean NOT NULL DEFAULT false,
  ADD COLUMN influence_updated_at timestamp with time zone;

COMMENT ON COLUMN public.stats_taste_profile.influences_shared_taste IS
  'True when this listener is a current Premium member with stats tracking on. Show similarity uses only these rows.';

COMMENT ON COLUMN public.stats_taste_profile.influence_updated_at IS
  'When influences_shared_taste last changed. Score fade uses scores_updated_at.';
