import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    ManyToOne,
    JoinColumn,
} from 'typeorm';
import { User } from './user';

@Entity('refresh_tokens')
export class RefreshToken {
    @PrimaryGeneratedColumn('uuid')
        id: string;

    @Column()
        token: string;

    @Column()
        userId: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'userId' })
        user: User;

    @Column()
        expiresAt: Date;

    @Column({ default: false })
        revoked: boolean;

    @Column({ type: 'timestamp', nullable: true })
        revokedAt: Date | null;

    @CreateDateColumn()
        createdAt: Date;
}
