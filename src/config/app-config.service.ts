import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AppConfigService {
  constructor(private readonly configService: ConfigService) {}

  get port(): number {
    return this.configService.get<number>('PORT', 3000);
  }

  get database() {
    return {
      type: this.configService.get<'postgres' | 'sqlite'>('DB_TYPE', 'postgres'),
      host: this.configService.get<string>('DB_HOST', 'localhost'),
      port: this.configService.get<number>('DB_PORT', 5432),
      username: this.configService.get<string>('DB_USERNAME', 'postgres'),
      password: this.configService.get<string>('DB_PASSWORD', 'postgres'),
      database: this.configService.get<string>('DB_DATABASE', 'easyecom_db'),
    };
  }

  get urbaneBolt() {
    return {
      baseUrl: this.configService.get<string>('URBANEBOLT_BASE_URL', 'https://uat.urbanebolt.in/api/v1'),
      username: this.configService.get<string>('URBANEBOLT_USERNAME')!,
      password: this.configService.get<string>('URBANEBOLT_PASSWORD')!,
      timeoutMs: this.configService.get<number>('URBANEBOLT_TIMEOUT_MS', 10000),
      retries: this.configService.get<number>('URBANEBOLT_RETRIES', 3),
      backoffFactor: this.configService.get<number>('URBANEBOLT_BACKOFF_FACTOR', 2),
      customerCode: this.configService.get<string>('URBANEBOLT_CUSTOMER_CODE', 'UEBCUS0008'),
    };
  }

  get mockCourier() {
    return {
      delayMs: this.configService.get<number>('MOCK_COURIER_DELAY_MS', 500),
    };
  }
}
