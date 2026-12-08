-- Which recommendation source stored the row. 1 listeners, 2 creators (podroll),
-- 3 shared credited people, 4 popular in the same categories. A lower number wins when a
-- show matches more than one source. Existing rows are listener recommendations.

ALTER TABLE public.stats_recommendation
  ADD COLUMN source smallint NOT NULL DEFAULT 1;

ALTER TABLE public.stats_recommendation
  ALTER COLUMN source DROP DEFAULT;

ALTER TABLE public.stats_recommendation
  ADD CONSTRAINT stats_recommendation_source_check
  CHECK (source >= 1 AND source <= 4);

COMMENT ON COLUMN public.stats_recommendation.source IS
  '1 listeners, 2 creators, 3 shared people, 4 categories. Lower numbers win.';
