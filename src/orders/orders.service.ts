import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { OrderEntity } from './entities/order.entity';
import { BulkBatchEntity } from './entities/bulk-batch.entity';
import { CreateOrderDto } from './dtos/create-order.dto';
import { CourierRegistry } from '../couriers/courier.registry';
import { OrdersRepository } from './repository/orders.repository';
import { BulkBatchRepository } from './repository/bulk-batch.repository';
import { CourierIntegrationException } from '../common/exceptions/courier-integration.exception';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly ordersRepository: OrdersRepository,
    private readonly batchRepository: BulkBatchRepository,
    private readonly courierRegistry: CourierRegistry,
  ) { }

  private normalizeStatus(status: string): string {
    const statuses = ['CREATED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED', 'FAILED'];
    const upper = status.toUpperCase();
    return statuses.includes(upper) ? upper : 'IN_TRANSIT';
  }

  async createOrder(dto: CreateOrderDto): Promise<OrderEntity> {
    const { orderId, courier_partner } = dto;

    this.logger.log(`Manifesting order: ${orderId} (${courier_partner})`);

    const existingOrder = await this.ordersRepository.findByOrderId(orderId);
    if (existingOrder) {
      this.logger.warn(`Order ${orderId} already exists. Returning cached manifest.`);
      return existingOrder;
    }

    const adapter = this.courierRegistry.getAdapter(courier_partner);
    const order = await this.ordersRepository.createOrder(dto);

    try {
      const result = await adapter.createShipment(dto);

      if (result.success) {
        order.awb = result.awb;
        order.courierOrderId = result.courierOrderId;
        order.status = this.normalizeStatus(result.status);
        order.responsePayload = result.rawResponse;
        await this.ordersRepository.saveOrder(order);

        await this.ordersRepository.addTrackingHistory(
          order.orderId,
          order.awb,
          order.status,
          {
            activity: 'Shipment created and manifested.',
            timestamp: new Date(),
            details: result.rawResponse,
          },
        );

        return order;
      } else {
        order.status = 'FAILED';
        order.responsePayload = result.rawResponse;
        await this.ordersRepository.saveOrder(order);

        throw new CourierIntegrationException(
          'COURIER_MANIFEST_FAILED',
          result.errorReason || 'Courier partner rejected manifest creation',
          HttpStatus.BAD_REQUEST,
          result.rawResponse,
        );
      }
    } catch (error: any) {
      order.status = 'FAILED';
      order.responsePayload = error.details || error.message;
      await this.ordersRepository.saveOrder(order);
      throw error;
    }
  }

  async trackOrder(orderIdentifier: string): Promise<{ order: OrderEntity; history: any[]; error?: string }> {
    const order = await this.ordersRepository.findByOrderIdOrAwb(orderIdentifier);

    if (!order) {
      throw new CourierIntegrationException(
        'ORDER_NOT_FOUND',
        `Order or AWB with identifier '${orderIdentifier}' was not found.`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (!order.awb) {
      const localHistory = await this.ordersRepository.findTrackingHistory(order.orderId);
      return { order, history: localHistory };
    }

    if (order.status === 'DELIVERED' || order.status === 'CANCELLED') {
      const localHistory = await this.ordersRepository.findTrackingHistory(order.orderId);
      return { order, history: localHistory };
    }

    try {
      const adapter = this.courierRegistry.getAdapter(order.courierPartner);
      const trackingResult = await adapter.trackShipment(order.awb);

      if (trackingResult.success) {
        const oldStatus = order.status;
        const newStatus = this.normalizeStatus(trackingResult.status);

        if (oldStatus !== newStatus) {
          order.status = newStatus;
          await this.ordersRepository.saveOrder(order);
        }

        const existingScans = await this.ordersRepository.findTrackingHistory(order.orderId);

        // Deduplicate scans: only write logs that aren't already represented in our ledger.
        for (const scan of trackingResult.history) {
          const isAlreadySaved = existingScans.some(
            (saved) =>
              saved.status === scan.status &&
              Math.abs(new Date(saved.timestamp).getTime() - new Date(scan.timestamp).getTime()) < 10000,
          );

          if (!isAlreadySaved) {
            await this.ordersRepository.addTrackingHistory(
              order.orderId,
              order.awb,
              scan.status,
              scan.rawPayload || scan,
            );
          }
        }
      }

      const updatedHistory = await this.ordersRepository.findTrackingHistory(order.orderId);
      return { order, history: updatedHistory };
    } catch (error: any) {
      this.logger.error(`Live tracking failed for AWB: ${order.awb}. Serving cached logs.`, error.stack);

      const localHistory = await this.ordersRepository.findTrackingHistory(order.orderId);
      return {
        order,
        history: localHistory,
        error: 'Live tracking was unavailable. Showing cached information.',
      };
    }
  }

  async cancelOrder(orderId: string): Promise<any> {
    const order = await this.ordersRepository.findByOrderId(orderId);
    if (!order) {
      throw new CourierIntegrationException(
        'ORDER_NOT_FOUND',
        `Order with ID '${orderId}' was not found.`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (order.status === 'CANCELLED') {
      return { success: true, message: 'Shipment has already been cancelled.' };
    }

    if (['DELIVERED', 'IN_TRANSIT'].includes(order.status)) {
      throw new CourierIntegrationException(
        'ORDER_NOT_CANCELLABLE',
        `Cannot cancel shipment in '${order.status}' status.`,
        HttpStatus.BAD_REQUEST,
      );
    }

    if (!order.awb) {
      order.status = 'CANCELLED';
      await this.ordersRepository.saveOrder(order);
      await this.ordersRepository.addTrackingHistory(order.orderId, 'N/A', 'CANCELLED', {
        activity: 'Cancellation request processed locally (no AWB existed).',
      });
      return { success: true, message: 'Shipment cancelled locally.' };
    }

    const adapter = this.courierRegistry.getAdapter(order.courierPartner);
    const cancelResult = await adapter.cancelShipment(order.awb);

    if (cancelResult.success) {
      order.status = 'CANCELLED';
      await this.ordersRepository.saveOrder(order);
      await this.ordersRepository.addTrackingHistory(order.orderId, order.awb, 'CANCELLED', cancelResult.rawPayload);

      return {
        success: true,
        message: cancelResult.message || 'Shipment cancelled successfully.',
      };
    } else {
      throw new CourierIntegrationException(
        'COURIER_CANCELLATION_FAILED',
        'Courier rejected shipment cancellation request.',
        HttpStatus.BAD_REQUEST,
        cancelResult.rawPayload,
      );
    }
  }

  async bulkCreateOrders(orders: CreateOrderDto[]): Promise<BulkBatchEntity> {
    if (orders.length > 100) {
      throw new CourierIntegrationException(
        'BULK_LIMIT_EXCEEDED',
        'Bulk orders endpoint supports a maximum of 100 orders per request.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const batch = await this.batchRepository.createBatch(orders.length);

    this.processBulkBatchInBackground(batch.id, orders).catch((err) => {
      this.logger.error(`Error in bulk processing for batch ${batch.id}: ${err.message}`, err.stack);
    });

    return batch;
  }

  /**
   * background runner chunking orders to throttle requests and avoid rate limits.
   */
  private async processBulkBatchInBackground(batchId: string, orders: CreateOrderDto[]) {
    const batch = await this.batchRepository.findById(batchId);
    if (!batch) return;

    batch.status = 'PROCESSING';
    await this.batchRepository.saveBatch(batch);

    const results: any[] = [];
    let processedCount = 0;

    // Process orders in chunks of 10 concurrently to prevent rate limit limits
    const chunkSize = 10;
    for (let i = 0; i < orders.length; i += chunkSize) {
      const chunk = orders.slice(i, i + chunkSize);

      const chunkPromises = chunk.map(async (orderDto) => {
        try {
          const duplicate = await this.ordersRepository.findByOrderId(orderDto.orderId);
          if (duplicate) {
            return {
              orderId: orderDto.orderId,
              success: false,
              reason: 'Duplicate order_id.',
            };
          }

          const createdOrder = await this.createOrder(orderDto);
          return {
            orderId: createdOrder.orderId,
            success: true,
            awb: createdOrder.awb,
            status: createdOrder.status,
            courierPartner: createdOrder.courierPartner,
          };
        } catch (error: any) {
          return {
            orderId: orderDto.orderId,
            success: false,
            reason: error.message || 'Courier API manifest creation failed.',
            errorCode: error.errorCode || 'COURIER_ERROR',
          };
        }
      });

      const chunkResults = await Promise.allSettled(chunkPromises);

      for (const res of chunkResults) {
        if (res.status === 'fulfilled') {
          results.push(res.value);
        } else {
          results.push({
            success: false,
            reason: res.reason?.message || 'Unhandled chunk task rejection.',
          });
        }
      }

      processedCount += chunk.length;
      batch.processedOrders = processedCount;
      batch.results = [...results];
      await this.batchRepository.saveBatch(batch);
    }

    batch.status = 'COMPLETED';
    await this.batchRepository.saveBatch(batch);
  }

  async getBulkBatchStatus(batchId: string): Promise<BulkBatchEntity> {
    const batch = await this.batchRepository.findById(batchId);
    if (!batch) {
      throw new CourierIntegrationException(
        'BATCH_NOT_FOUND',
        `Bulk batch '${batchId}' was not found.`,
        HttpStatus.NOT_FOUND,
      );
    }
    return batch;
  }
}
