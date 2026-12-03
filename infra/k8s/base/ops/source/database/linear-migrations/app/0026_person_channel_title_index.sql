-- Top shows for a person are the highest item counts. The leading person_id
-- also serves the lookups that used the person-only index.

CREATE INDEX channel_item_person_count_person_item_count_idx
    ON public.channel_item_person_count USING btree (person_id, item_count DESC, channel_id);

DROP INDEX public.channel_item_person_count_person_id_idx;
