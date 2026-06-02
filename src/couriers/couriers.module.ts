import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CourierRegistry } from './courier.registry';
import { UrbaneBoltAdapter } from './adapters/urbanebolt.adapter';
import { MockCourierAdapter } from './adapters/mock-courier.adapter';

@Module({
  imports: [ConfigModule],
  providers: [UrbaneBoltAdapter, MockCourierAdapter, CourierRegistry],
  exports: [CourierRegistry],
})
export class CouriersModule {}
