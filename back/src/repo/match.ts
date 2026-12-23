import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { Gamemode } from '../game/types.js';

@Entity({ name: 'matches' })
export class Match {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar' })
  gamemode: Gamemode;

  @Column()
  player1Id: number;

  @Column()
  player2Id: number;

  @Column({ type: 'int', nullable: true })
  winnerId: number | null;

  @CreateDateColumn()
  playedAt: Date;
}
