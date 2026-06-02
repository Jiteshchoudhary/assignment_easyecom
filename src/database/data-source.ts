import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { OrderEntity } from '../orders/entities/order.entity';
import { TrackingHistoryEntity } from '../orders/entities/tracking-history.entity';
import { BulkBatchEntity } from '../orders/entities/bulk-batch.entity';

dotenv.config();

const dbType = process.env.DB_TYPE || 'postgres';

export const AppDataSource = new DataSource(
  (dbType === 'sqlite'
    ? {
        type: 'sqlite',
        database: 'database.sqlite',
        entities: [OrderEntity, TrackingHistoryEntity, BulkBatchEntity],
        migrations: ['src/database/migrations/*.ts'],
        synchronize: false,
      }
    : {
        type: 'postgres',
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT) || 5432,
        username: process.env.DB_USERNAME || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
        database: process.env.DB_DATABASE || 'easyecom_db',
        entities: [OrderEntity, TrackingHistoryEntity, BulkBatchEntity],
        migrations: ['src/database/migrations/*.ts'],
        synchronize: false, // Ensure synchronize is false when using migrations!
      }) as any
);
