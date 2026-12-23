import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { Gamemode } from '../game/types.js';

@Entity({ name: 'player_stats' })
export class PlayerStats {
  @PrimaryColumn()
  userId: number;

  @PrimaryColumn({ type: 'varchar' })
  gamemode: Gamemode;

  @Column({ type: 'int', default: 1000 })
  elo: number;

  @Column({ type: 'int', default: 0 })
  wins: number;

  @Column({ type: 'int', default: 0 })
  losses: number;

  @Column({ type: 'int', default: 0 })
  draws: number;
}
