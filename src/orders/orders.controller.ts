import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  ValidationPipe,
  UsePipes,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { OrderMapper } from './mappers/order.mapper';
import { CreateOrderDto, BulkCreateOrdersDto } from './dtos/create-order.dto';

@ApiTags('Orders')
@Controller('api/v1/orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly orderMapper: OrderMapper,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @ApiOperation({
    summary: 'Manifest order',
    description: 'Creates a single shipping shipment with the selected courier partner.',
  })
  @ApiBody({ type: CreateOrderDto })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Order manifested successfully.' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid payload or adapter error.' })
  async createOrder(@Body() createOrderDto: CreateOrderDto) {
    const order = await this.ordersService.createOrder(createOrderDto);
    return {
      success: true,
      message: 'Shipment created successfully',
      data: this.orderMapper.toOrderResponse(order),
    };
  }

  @Post('bulk')
  @HttpCode(HttpStatus.ACCEPTED)
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @ApiOperation({
    summary: 'Bulk manifest orders',
    description: 'Processes up to 100 orders concurrently in the background and returns a batch ID.',
  })
  @ApiBody({ type: BulkCreateOrdersDto })
  @ApiResponse({ status: HttpStatus.ACCEPTED, description: 'Bulk manifest batch created.' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Batch limit exceeded.' })
  async bulkCreateOrders(@Body() bulkDto: BulkCreateOrdersDto) {
    const batch = await this.ordersService.bulkCreateOrders(bulkDto.orders);
    return {
      success: true,
      message: 'Bulk shipment processing started in background',
      data: {
        success: true,
        batchId: batch.id,
        status: batch.status,
        totalOrders: batch.totalOrders,
        createdAt: batch.createdAt,
      },
    };
  }

  @Get('bulk/:batchId')
  @ApiOperation({
    summary: 'Get bulk batch status',
    description: 'Returns progress, status and results of a bulk manifest batch.',
  })
  @ApiParam({ name: 'batchId', description: 'Bulk batch UUID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Batch status details fetched.' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Batch not found.' })
  async getBulkBatchStatus(@Param('batchId') batchId: string) {
    const batch = await this.ordersService.getBulkBatchStatus(batchId);
    return {
      success: true,
      data: this.orderMapper.toBatchResponse(batch),
    };
  }

  @Get(':orderId/track')
  @ApiOperation({
    summary: 'Track shipment',
    description: 'Pulls the dynamic scans history for an order or tracking AWB.',
  })
  @ApiParam({ name: 'orderId', description: 'Internal client order ID or AWB' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Scans history fetched.' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Order not found.' })
  async trackOrder(@Param('orderId') orderId: string) {
    const tracking = await this.ordersService.trackOrder(orderId);
    return {
      success: true,
      data: this.orderMapper.toTrackResponse(tracking.order, tracking.history, tracking.error),
    };
  }

  @Post(':orderId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel shipment',
    description: 'Cancels shipment with the courier partner and flags cancellation locally.',
  })
  @ApiParam({ name: 'orderId', description: 'Internal client order ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Cancellation confirmed.' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Order not in a cancellable state.' })
  async cancelOrder(@Param('orderId') orderId: string) {
    const cancellation = await this.ordersService.cancelOrder(orderId);
    return {
      success: true,
      message: cancellation.message,
    };
  }
}
