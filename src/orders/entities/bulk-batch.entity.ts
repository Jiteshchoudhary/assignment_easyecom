import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('bulk_batches')
export class BulkBatchEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  totalOrders: number;

  @Column({ default: 0 })
  processedOrders: number;

  @Column({ default: 'PENDING' })
  status: string; // PENDING, PROCESSING, COMPLETED, FAILED

  @Column({ type: 'simple-json', nullable: true })
  results: any[]; // Stores success/failure outcome and awb for each item

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
