import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import {
  CourierAdapter,
  ShipmentResult,
  TrackingResult,
  CancellationResult,
} from '../interfaces/courier-adapter.interface';

@Injectable()
export class MockCourierAdapter implements CourierAdapter {
  private readonly logger = new Logger(MockCourierAdapter.name);

  constructor(private readonly appConfig: AppConfigService) {}

  private async simulateNetworkDelay(): Promise<void> {
    const delay = this.appConfig.mockCourier.delayMs;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  async createShipment(payload: any): Promise<ShipmentResult> {
    await this.simulateNetworkDelay();

    if (payload.orderId.includes('fail')) {
      return {
        success: false,
        courierOrderId: '',
        awb: '',
        status: 'FAILED',
        rawRequest: payload,
        rawResponse: { error: 'Mock simulation triggered failure' },
        errorReason: 'Mock simulation failure reason',
      };
    }

    const randomSuffix = Math.floor(10000000 + Math.random() * 90000000);
    const mockAwb = `MC${randomSuffix}`;
    const mockCourierOrderId = `MCO-${payload.orderId}`;

    return {
      success: true,
      courierOrderId: mockCourierOrderId,
      awb: mockAwb,
      status: 'CREATED',
      rawRequest: payload,
      rawResponse: {
        message: 'Mock Order Manifested Successfully',
        awb: mockAwb,
        courier_order_id: mockCourierOrderId,
        status: 'manifested',
      },
    };
  }

  async trackShipment(awb: string): Promise<TrackingResult> {
    await this.simulateNetworkDelay();

    const now = new Date();
    const createdTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const pickedTime = new Date(now.getTime() - 12 * 60 * 60 * 1000);
    const transitTime = new Date(now.getTime() - 4 * 60 * 60 * 1000);

    return {
      success: true,
      status: 'IN_TRANSIT',
      awb,
      history: [
        {
          status: 'CREATED',
          activity: 'Shipment info registered in system',
          location: 'Mock Warehouse, Delhi',
          timestamp: createdTime,
          rawPayload: { info: 'Manifest created' },
        },
        {
          status: 'PICKED_UP',
          activity: 'Shipment picked up by courier service',
          location: 'Mock Hub, Delhi',
          timestamp: pickedTime,
          rawPayload: { info: 'Pickup success' },
        },
        {
          status: 'IN_TRANSIT',
          activity: 'Shipment is in transit to destination',
          location: 'Mock Hub, Mumbai',
          timestamp: transitTime,
          rawPayload: { info: 'In transit status updated' },
        },
      ],
      rawPayload: {
        awb,
        current_status: 'in_transit',
        last_updated: now.toISOString(),
      },
    };
  }

  async cancelShipment(awb: string): Promise<CancellationResult> {
    await this.simulateNetworkDelay();

    return {
      success: true,
      awb,
      message: 'Mock shipment cancelled successfully before pickup',
      rawPayload: {
        awb,
        status: 'cancelled',
        cancellation_date: new Date().toISOString(),
      },
    };
  }
}
