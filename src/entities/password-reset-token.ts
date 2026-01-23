import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user';

@Entity({ name: 'password_reset_tokens' })
export class PasswordResetToken {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column('varchar')
    token: string; // hashed token

    @Index()
    @Column('uuid')
    userId: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user: User;

    @Column('timestamp')
    expiresAt: Date;

    @Column('boolean', { default: false })
    used: boolean;

    @CreateDateColumn()
    createdAt: Date;
}
