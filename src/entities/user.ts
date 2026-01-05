import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity("users")
export class User {
  @PrimaryGeneratedColumn("uuid")
    id!: string;

  @Index({ unique: true })
  @Column()
    email!: string;

  @Column()
    password!: string;

  @Column()
    firstName!: string;

  @Column()
    lastName!: string;

  @CreateDateColumn()
    createdAt!: Date;

  @UpdateDateColumn()
    updatedAt!: Date;
}
