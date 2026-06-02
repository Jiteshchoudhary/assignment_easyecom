import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { OrderEntity } from './entities/order.entity';
import { TrackingHistoryEntity } from './entities/tracking-history.entity';
import { BulkBatchEntity } from './entities/bulk-batch.entity';
import { OrdersRepository } from './repository/orders.repository';
import { BulkBatchRepository } from './repository/bulk-batch.repository';
import { OrderMapper } from './mappers/order.mapper';
import { CouriersModule } from '../couriers/couriers.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([OrderEntity, TrackingHistoryEntity, BulkBatchEntity]),
    CouriersModule,
  ],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    OrdersRepository,
    BulkBatchRepository,
    OrderMapper,
  ],
  exports: [
    OrdersService,
    OrdersRepository,
    BulkBatchRepository,
    OrderMapper,
  ],
})
export class OrdersModule {}
