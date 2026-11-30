-- Per-person notification opt-in. A row means Allow is on for that person.
-- notify_for_hosted_shows includes episodes of a show that lists the person as a regular.
-- person_id_text is stored so the account payload can name the person without a join.

CREATE TABLE public.account_notification_person (
    account_id integer NOT NULL,
    person_id integer NOT NULL,
    person_id_text public.nano_id_v2 NOT NULL,
    notify_for_hosted_shows boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_notification_person_pkey PRIMARY KEY (account_id, person_id),
    CONSTRAINT account_notification_person_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.account(id) ON DELETE CASCADE,
    CONSTRAINT account_notification_person_person_id_fkey FOREIGN KEY (person_id) REFERENCES public.person(id) ON DELETE CASCADE
);

CREATE INDEX account_notification_person_person_id_idx
  ON public.account_notification_person (person_id);
