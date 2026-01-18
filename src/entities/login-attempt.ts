import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity({ name: "login_attempts" })
@Index(["identifier"])
export class LoginAttempt {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ nullable: false })
  identifier: string;

  @Column({ nullable: false, default: 0 })
  attempts: number;

  @Column({ type: "timestamp", nullable: true })
  blockedUntil: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
