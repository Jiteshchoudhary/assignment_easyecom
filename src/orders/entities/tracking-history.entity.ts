import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('tracking_histories')
export class TrackingHistoryEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  orderId: string;

  @Column()
  awb: string;

  @Column()
  status: string;

  @Column({ type: 'simple-json', nullable: true })
  rawPayload: any;

  @CreateDateColumn()
  timestamp: Date;
}
