import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    PrimaryGeneratedColumn,
} from 'typeorm';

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

    @Column('timestamp')
    expiresAt: Date;

    @Column('boolean', { default: false })
    used: boolean;

    @CreateDateColumn()
    createdAt: Date;
}
