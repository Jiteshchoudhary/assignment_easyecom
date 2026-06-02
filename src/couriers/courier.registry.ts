import { Injectable, HttpStatus } from '@nestjs/common';
import { CourierAdapter } from './interfaces/courier-adapter.interface';
import { UrbaneBoltAdapter } from './adapters/urbanebolt.adapter';
import { MockCourierAdapter } from './adapters/mock-courier.adapter';
import { CourierIntegrationException } from '../common/exceptions/courier-integration.exception';

@Injectable()
export class CourierRegistry {
  private readonly adapters = new Map<string, CourierAdapter>();

  constructor(
    private readonly urbaneBoltAdapter: UrbaneBoltAdapter,
    private readonly mockCourierAdapter: MockCourierAdapter,
  ) {
    this.register('urbanebolt', this.urbaneBoltAdapter);
    this.register('mockcourier', this.mockCourierAdapter);
  }

  register(name: string, adapter: CourierAdapter) {
    this.adapters.set(name.toLowerCase(), adapter);
  }

  getAdapter(name: string): CourierAdapter {
    const normalizedName = name.toLowerCase();
    const adapter = this.adapters.get(normalizedName);

    if (!adapter) {
      throw new CourierIntegrationException(
        'UNKNOWN_COURIER_PARTNER',
        `Courier partner '${name}' is not supported.`,
        HttpStatus.BAD_REQUEST,
        {
          supported_couriers: Array.from(this.adapters.keys()),
        },
      );
    }

    return adapter;
  }

  getSupportedCouriers(): string[] {
    return Array.from(this.adapters.keys());
  }
}
