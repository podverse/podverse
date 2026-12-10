import type { Channel } from '@orm/entities/channel/channel.js';
import type { Relation } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';

/**
 * One row per listener and show (podcast, album, or artist channel). Scores decay and are faded
 * to the current time before comparison; see docs/features/POPULARITY-AND-TASTE-PROFILE.md.
 */
@Entity('stats_taste_profile')
export class StatsTasteProfile {
  @PrimaryColumn({ type: 'uuid' })
  listener_id!: string;

  @PrimaryColumn({ type: 'integer' })
  channel_id!: number;

  @Column({ type: 'integer', default: 0 })
  listen_count!: number;

  @Column({ type: 'integer', default: 0 })
  completion_count!: number;

  @Column({ type: 'timestamptz' })
  first_listened_at!: Date;

  @Column({ type: 'timestamptz' })
  last_listened_at!: Date;

  @Column({ type: 'timestamptz' })
  scores_updated_at!: Date;

  @Column({ type: 'double precision', default: 0 })
  recent_score!: number;

  @Column({ type: 'double precision', default: 0 })
  long_term_score!: number;

  /** Listener-applied 1–5 weight. Null until the first apply; later listens do not move it. */
  @Column({ type: 'smallint', nullable: true })
  weight_override!: number | null;

  /** When `weight_override` was last applied. Null while the override is null. */
  @Column({ type: 'timestamptz', nullable: true })
  weight_override_at!: Date | null;

  /**
   * True when this listener is a current Premium member with stats tracking on.
   * Show similarity uses only these rows. A listener's own recommendations still use every row.
   */
  @Column({ type: 'boolean', default: false })
  influences_shared_taste!: boolean;

  /** When `influences_shared_taste` last changed. Score fade uses `scores_updated_at`. */
  @Column({ type: 'timestamptz', nullable: true })
  influence_updated_at!: Date | null;

  @ManyToOne('Channel', (channel: Channel) => channel.id, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'channel_id' })
  channel!: Relation<Channel>;
}
