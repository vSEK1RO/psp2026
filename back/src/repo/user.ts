import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';
import { IdDTO, UserDTO } from '../dto.js';

@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn()
  id: IdDTO;

  @Column()
  email: string;

  @Column()
  name: string;

  @Column()
  picture: string;

  @Column({ type: 'enum', enum: UserDTO.shape.role.options })
  role: UserDTO['role'];

  @Column({ type: 'int', nullable: true })
  hiddenBy: UserDTO['hiddenBy']
}
