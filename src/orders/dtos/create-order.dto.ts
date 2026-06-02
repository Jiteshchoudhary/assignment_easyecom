import {
  IsString,
  IsNumber,
  IsNotEmpty,
  IsOptional,
  ValidateNested,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AddressDto {
  @ApiProperty({ example: 'Delhi Supplier Warehouse', description: 'Name of the shipper or recipient contact' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'delhi.wh@retailer.com', description: 'Contact email address' })
  @IsString()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: '9876543210', description: 'Contact mobile number' })
  @IsNotEmpty()
  mobile: string | number;

  @ApiProperty({ example: 'Building 4, Sector 15, Industrial Area', description: 'Full physical address details' })
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiPropertyOptional({ example: 'Seller', description: 'Address label/category (Seller, Home, Warehouse)', default: 'Seller' })
  @IsString()
  @IsOptional()
  addressType?: string;

  @ApiProperty({ example: 'Govindpura', description: 'City name' })
  @IsString()
  @IsNotEmpty()
  city: string;

  @ApiProperty({ example: 'BHOPAL', description: 'State name' })
  @IsString()
  @IsNotEmpty()
  state: string;

  @ApiProperty({ example: 'INDIA', description: 'Country name' })
  @IsString()
  @IsNotEmpty()
  country: string;

  @ApiProperty({ example: '122017', description: 'Pincode/ZIP code' })
  @IsNotEmpty()
  pincode: string | number;
}

export class DimensionsDto {
  @ApiProperty({ example: 10, description: 'Package height in centimeters' })
  @IsNumber()
  @IsNotEmpty()
  height: number;

  @ApiProperty({ example: 15, description: 'Package length in centimeters' })
  @IsNumber()
  @IsNotEmpty()
  length: number;

  @ApiProperty({ example: 10, description: 'Package breadth/width in centimeters' })
  @IsNumber()
  @IsNotEmpty()
  breadth: number;
}

export class CreateOrderDto {
  @ApiProperty({ example: 'urbanebolt', description: 'Courier partner identifier (e.g. urbanebolt, mockcourier)' })
  @IsString()
  @IsNotEmpty()
  courier_partner: string;

  @ApiProperty({ example: 'ORD-TEST-1001', description: 'Unique internal Order/Shipment ID for idempotency checks' })
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @ApiProperty({ example: 1500, description: 'Declared value of shipment items' })
  @IsNumber()
  @IsNotEmpty()
  declaredValue: number;

  @ApiProperty({ example: 0, description: 'Value to collect on delivery (COD amount)' })
  @IsNumber()
  @IsNotEmpty()
  collectableValue: number;

  @ApiProperty({ example: 'NDD', description: 'Delivery service level: SDD (Same Day), NDD (Next Day), Standard' })
  @IsString()
  @IsNotEmpty()
  serviceType: string;

  @ApiProperty({ example: 'PPD', description: 'Payment Mode: COD (Cash on Delivery), PPD (Prepaid)' })
  @IsString()
  @IsNotEmpty()
  payMode: string;

  @ApiProperty({ example: 1, description: 'Total number of items/pieces inside package' })
  @IsNumber()
  @IsNotEmpty()
  pieces: number;

  @ApiProperty({ example: 1.2, description: 'Package actual weight in kilograms' })
  @IsNumber()
  @IsNotEmpty()
  weight: number;

  @ApiProperty({ type: () => DimensionsDto, description: 'Package dimensions package details' })
  @IsObject()
  @ValidateNested()
  @Type(() => DimensionsDto)
  dimensions: DimensionsDto;

  @ApiProperty({ example: 'E-Commerce Electronics', description: 'Brief description of items inside shipment' })
  @IsString()
  @IsNotEmpty()
  itemDescription: string;

  @ApiProperty({ example: 1, description: 'Quantity of items' })
  @IsNumber()
  @IsNotEmpty()
  itemQuantity: number;

  @ApiProperty({ example: 'INV-2026-001', description: 'Retail Invoice Number' })
  @IsString()
  @IsNotEmpty()
  invoiceNumber: string;

  @ApiProperty({ example: '2026-06-01', description: 'Retail Invoice Date (YYYY-MM-DD)' })
  @IsString()
  @IsNotEmpty()
  invoiceDate: string;

  @ApiProperty({ example: 1500, description: 'Invoice monetary value' })
  @IsNumber()
  @IsNotEmpty()
  invoiceValue: number;

  @ApiProperty({ type: () => AddressDto, description: 'Shipper details' })
  @IsObject()
  @ValidateNested()
  @Type(() => AddressDto)
  shipper: AddressDto;

  @ApiProperty({ type: () => AddressDto, description: 'Recipient/Consignee details' })
  @IsObject()
  @ValidateNested()
  @Type(() => AddressDto)
  recipient: AddressDto;

  @ApiPropertyOptional({ type: () => AddressDto, description: 'Optional Return-to-Origin Address' })
  @IsObject()
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  returnAddress?: AddressDto;
}

export class BulkCreateOrdersDto {
  @ApiProperty({ type: [CreateOrderDto], description: 'Array of orders to manifest (supports up to 100 items)' })
  @IsNotEmpty()
  orders: CreateOrderDto[];
}
