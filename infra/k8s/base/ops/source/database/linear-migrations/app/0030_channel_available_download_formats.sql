ALTER TABLE public.channel
    ADD COLUMN available_download_formats jsonb DEFAULT '[]'::jsonb NOT NULL;

COMMENT ON COLUMN public.channel.available_download_formats IS
  'Distinct saveable download formats from current items that offer more than one format. Replaced on each parse; empty when no item offers a choice.';
