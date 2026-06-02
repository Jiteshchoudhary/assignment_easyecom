import { Injectable } from '@nestjs/common';
import { OrderEntity } from '../entities/order.entity';
import { BulkBatchEntity } from '../entities/bulk-batch.entity';

@Injectable()
export class OrderMapper {
  toOrderResponse(order: OrderEntity) {
    return {
      id: order.id,
      orderId: order.orderId,
      courierPartner: order.courierPartner,
      courierOrderId: order.courierOrderId,
      awb: order.awb,
      status: order.status,
      createdAt: order.createdAt,
    };
  }

  toTrackResponse(order: OrderEntity, history: any[], error?: string) {
    return {
      orderId: order.orderId,
      courierPartner: order.courierPartner,
      awb: order.awb,
      status: order.status,
      history: history.map((scan) => ({
        id: scan.id,
        status: scan.status,
        location: scan.location || scan.rawPayload?.location || '',
        activity: scan.activity || scan.rawPayload?.activity || scan.rawPayload?.remark || '',
        timestamp: scan.timestamp,
      })),
      ...(error ? { error } : {}),
    };
  }

  toBatchResponse(batch: BulkBatchEntity) {
    return {
      id: batch.id,
      totalOrders: batch.totalOrders,
      processedOrders: batch.processedOrders,
      status: batch.status,
      results: batch.results || [],
      createdAt: batch.createdAt,
      updatedAt: batch.updatedAt,
    };
  }
}
