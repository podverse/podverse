export interface DTOAccountNotificationPerson {
  account_id: number;
  person_id: number;
  person_id_text: string;
  notify_for_hosted_shows: boolean;
  created_at?: string;
}
