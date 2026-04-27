import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity({ name: 'users' })
export class User {
    @PrimaryGeneratedColumn('uuid')
        id: string;

    @Column({ unique: true })
        email: string;

    @Column()
        password: string; // stored as "<salt>.<hash>"

    @Column()
        firstName: string;

    @Column()
        lastName: string;

    @CreateDateColumn()
        createdAt: Date;

    @UpdateDateColumn()
        updatedAt: Date;
}
