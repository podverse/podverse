ALTER TABLE public.account_settings
  ADD COLUMN value_for_value_accepted boolean,
  ADD COLUMN value_for_value_agreement_version character varying(64),
  ADD COLUMN value_for_value_decided_at timestamp with time zone;

COMMENT ON COLUMN public.account_settings.value_for_value_accepted IS
  'True when the account accepted the Value for Value agreement. False when the account declined. Null when the account has not decided.';

COMMENT ON COLUMN public.account_settings.value_for_value_agreement_version IS
  'Date-shaped id stored with the last Yes or No. A newer server id makes a stored Yes stale.';

COMMENT ON COLUMN public.account_settings.value_for_value_decided_at IS
  'When the account last recorded a Yes or No.';
