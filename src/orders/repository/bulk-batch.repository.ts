import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BulkBatchEntity } from '../entities/bulk-batch.entity';

@Injectable()
export class BulkBatchRepository {
  constructor(
    @InjectRepository(BulkBatchEntity)
    private readonly batchRepo: Repository<BulkBatchEntity>,
  ) {}

  async createBatch(totalOrders: number): Promise<BulkBatchEntity> {
    const batch = this.batchRepo.create({
      totalOrders,
      processedOrders: 0,
      status: 'PENDING',
      results: [],
    });
    return this.batchRepo.save(batch);
  }

  async saveBatch(batch: BulkBatchEntity): Promise<BulkBatchEntity> {
    return this.batchRepo.save(batch);
  }

  async findById(id: string): Promise<BulkBatchEntity | null> {
    return this.batchRepo.findOne({ where: { id } });
  }
}
