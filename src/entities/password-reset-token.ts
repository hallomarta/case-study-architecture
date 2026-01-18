import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from "typeorm";
import { User } from "./user";

@Entity({ name: "password_reset_tokens" })
@Index(["userId"])
export class PasswordResetToken {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ nullable: false })
  token: string; // Hashed password reset token

  @Column({ nullable: false })
  userId: string; // Foreign key to users table

  @Column({ type: "timestamp", nullable: false })
  expiresAt: Date;

  @Column({ type: "timestamp", nullable: true })
  usedAt: Date | null; // Timestamp when token was used

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
