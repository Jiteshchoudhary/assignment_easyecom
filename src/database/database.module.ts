import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderEntity } from '../orders/entities/order.entity';
import { TrackingHistoryEntity } from '../orders/entities/tracking-history.entity';
import { BulkBatchEntity } from '../orders/entities/bulk-batch.entity';
import { AppConfigService } from '../config/app-config.service';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (appConfig: AppConfigService): any => {
        return {
          type: appConfig.database.type,
          host: appConfig.database.host,
          port: appConfig.database.port,
          username: appConfig.database.username,
          password: appConfig.database.password,
          database: appConfig.database.database,
          entities: [OrderEntity, TrackingHistoryEntity, BulkBatchEntity],
          synchronize: false,
          migrationsRun: true,
          migrations: ['dist/database/migrations/*.js'],
          logging: false,
        };
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule { }
