import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderEntity } from '../entities/order.entity';
import { TrackingHistoryEntity } from '../entities/tracking-history.entity';
import { CreateOrderDto } from '../dtos/create-order.dto';

@Injectable()
export class OrdersRepository {
  constructor(
    @InjectRepository(OrderEntity)
    private readonly orderRepo: Repository<OrderEntity>,
    @InjectRepository(TrackingHistoryEntity)
    private readonly trackingRepo: Repository<TrackingHistoryEntity>,
  ) {}

  async findByOrderId(orderId: string): Promise<OrderEntity | null> {
    return this.orderRepo.findOne({ where: { orderId } });
  }

  async findByOrderIdOrAwb(identifier: string): Promise<OrderEntity | null> {
    return this.orderRepo.findOne({
      where: [{ orderId: identifier }, { awb: identifier }],
    });
  }

  async createOrder(dto: CreateOrderDto): Promise<OrderEntity> {
    const order = this.orderRepo.create({
      orderId: dto.orderId,
      courierPartner: dto.courier_partner.toLowerCase(),
      status: 'PENDING',
      requestPayload: dto,
    });
    return this.orderRepo.save(order);
  }

  async saveOrder(order: OrderEntity): Promise<OrderEntity> {
    return this.orderRepo.save(order);
  }

  async addTrackingHistory(
    orderId: string,
    awb: string,
    status: string,
    rawPayload: any,
  ): Promise<TrackingHistoryEntity> {
    const history = this.trackingRepo.create({
      orderId,
      awb: awb || 'N/A',
      status: status.toUpperCase(),
      rawPayload,
    });
    return this.trackingRepo.save(history);
  }

  async findTrackingHistory(orderId: string): Promise<TrackingHistoryEntity[]> {
    return this.trackingRepo.find({
      where: { orderId },
      order: { timestamp: 'ASC' },
    });
  }
}
