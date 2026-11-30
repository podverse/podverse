import type { Account } from '@orm/entities/account/account.js';
import type { Person } from '@orm/entities/person/person.js';
import { NANO_ID_V2_MAX_LENGTH } from '@orm/lib/nanoid.js';
import type { Relation } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';

@Entity()
export class AccountNotificationPerson {
  @PrimaryColumn()
  account_id!: number;

  @PrimaryColumn()
  person_id!: number;

  @Column({ type: 'varchar', length: NANO_ID_V2_MAX_LENGTH })
  person_id_text!: string;

  @Column({ type: 'boolean', default: true })
  notify_for_hosted_shows!: boolean;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  created_at!: Date;

  @ManyToOne('Account', (account: Account) => account.account_notification_persons, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'account_id' })
  account!: Relation<Account>;

  @ManyToOne('Person', (person: Person) => person.id, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'person_id' })
  person!: Relation<Person>;
}
