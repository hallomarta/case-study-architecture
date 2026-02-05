import {Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn} from "typeorm";


@Entity()
export class User {
  @PrimaryGeneratedColumn("uuid")
      id!: string;

  @Column({ unique: true })
      email!: string;
  @Column()
      firstName!: string;

  @Column()
      lastName!: string;

  @Column({ select: false })
      hashed_password!: string;

  @CreateDateColumn()
      createdAt!: Date;

  @UpdateDateColumn()
      updatedAt!: Date;
}
