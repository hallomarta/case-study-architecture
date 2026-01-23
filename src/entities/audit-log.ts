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

@Entity({ name: 'audit_logs' })
export class AuditLog {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column('varchar')
    eventType: string;

    @Index()
    @Column('uuid', { nullable: true })
    userId: string | null;

    @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'userId' })
    user: User | null;

    @Index()
    @Column('varchar')
    email: string;

    @Column('varchar', { nullable: true })
    ipAddress: string | null;

    @Column('varchar', { nullable: true })
    userAgent: string | null;

    @Column('jsonb', { nullable: true })
    metadata: Record<string, unknown> | null;

    @CreateDateColumn()
    createdAt: Date;
}
