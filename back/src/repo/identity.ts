import { Entity, PrimaryColumn, OneToOne, JoinColumn } from 'typeorm';
import { User } from './user.js';

@Entity()
export class Identity {
  @PrimaryColumn()
  sub: string;

  @PrimaryColumn()
  service: string;

  @OneToOne(() => User, {
    nullable: false,
    onDelete: 'CASCADE',
    eager: true
  })
  @JoinColumn()
  user: User;
}
