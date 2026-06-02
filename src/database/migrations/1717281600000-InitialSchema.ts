import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class InitialSchema1717281600000 implements MigrationInterface {
  name = 'InitialSchema1717281600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';
    const uuidType = isPostgres ? 'uuid' : 'varchar';

    // 1. Create orders table
    await queryRunner.createTable(
      new Table({
        name: 'orders',
        columns: [
          {
            name: 'id',
            type: uuidType,
            isPrimary: true,
            generationStrategy: 'uuid',
            default: isPostgres ? 'gen_random_uuid()' : undefined,
          },
          {
            name: 'orderId',
            type: 'varchar',
            isNullable: false,
          },
          {
            name: 'courierPartner',
            type: 'varchar',
            isNullable: false,
          },
          {
            name: 'courierOrderId',
            type: 'varchar',
            isNullable: true,
          },
          {
            name: 'awb',
            type: 'varchar',
            isNullable: true,
          },
          {
            name: 'status',
            type: 'varchar',
            default: "'CREATED'",
            isNullable: false,
          },
          {
            name: 'requestPayload',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'responsePayload',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'createdAt',
            type: isPostgres ? 'timestamp with time zone' : 'datetime',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
          {
            name: 'updatedAt',
            type: isPostgres ? 'timestamp with time zone' : 'datetime',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
        ],
      }),
      true,
    );

    // Add indexes & uniqueness constraints
    await queryRunner.createIndex(
      'orders',
      new TableIndex({
        name: 'IDX_ORDERS_ORDER_ID',
        columnNames: ['orderId'],
        isUnique: true,
      }),
    );

    await queryRunner.createIndex(
      'orders',
      new TableIndex({
        name: 'IDX_ORDERS_AWB',
        columnNames: ['awb'],
      }),
    );

    // 2. Create tracking_histories table
    await queryRunner.createTable(
      new Table({
        name: 'tracking_histories',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'orderId',
            type: 'varchar',
            isNullable: false,
          },
          {
            name: 'awb',
            type: 'varchar',
            isNullable: false,
          },
          {
            name: 'status',
            type: 'varchar',
            isNullable: false,
          },
          {
            name: 'rawPayload',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'timestamp',
            type: isPostgres ? 'timestamp with time zone' : 'datetime',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
        ],
      }),
      true,
    );

    // 3. Create bulk_batches table
    await queryRunner.createTable(
      new Table({
        name: 'bulk_batches',
        columns: [
          {
            name: 'id',
            type: uuidType,
            isPrimary: true,
            generationStrategy: 'uuid',
            default: isPostgres ? 'gen_random_uuid()' : undefined,
          },
          {
            name: 'totalOrders',
            type: 'integer',
            isNullable: false,
          },
          {
            name: 'processedOrders',
            type: 'integer',
            default: 0,
            isNullable: false,
          },
          {
            name: 'status',
            type: 'varchar',
            default: "'PENDING'",
            isNullable: false,
          },
          {
            name: 'results',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'createdAt',
            type: isPostgres ? 'timestamp with time zone' : 'datetime',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
          {
            name: 'updatedAt',
            type: isPostgres ? 'timestamp with time zone' : 'datetime',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('bulk_batches');
    await queryRunner.dropTable('tracking_histories');
    await queryRunner.dropTable('orders');
  }
}
