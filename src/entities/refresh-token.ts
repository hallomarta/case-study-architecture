import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    PrimaryGeneratedColumn,
} from 'typeorm';

@Entity({ name: 'refresh_tokens' })
export class RefreshToken {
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
    revoked: boolean;

    @CreateDateColumn()
    createdAt: Date;
}
