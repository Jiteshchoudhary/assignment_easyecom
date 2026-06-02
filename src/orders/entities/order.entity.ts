import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('orders')
export class OrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column()
  orderId: string; // Internal order id/number from OMS, enforces idempotency

  @Column()
  courierPartner: string;

  @Column({ nullable: true })
  courierOrderId: string;

  @Column({ nullable: true })
  @Index()
  awb: string;

  @Column({ default: 'CREATED' })
  status: string; // CREATED, PICKED_UP, IN_TRANSIT, DELIVERED, CANCELLED, FAILED

  @Column({ type: 'simple-json', nullable: true })
  requestPayload: any;

  @Column({ type: 'simple-json', nullable: true })
  responsePayload: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
