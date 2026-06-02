# Multi-Courier Integration Platform

A logistics middleware backend built with NestJS, PostgreSQL, and TypeORM. This platform exposes a unified API to internal clients (such as order management systems or frontends) and dynamically translates generic shipping payloads to resolved courier partner APIs.

## Features

- **Pluggable Courier Architecture**: Integrate new courier partners without changing controllers, routes, DTOs, or core business services.
- **Isolated Database Module**: Decouples TypeORM connections into a separate `src/database/` directory.
- **TypeORM Migrations**: Secure database schema deployment via migrations instead of auto-synchronization.
- **Interactive Swagger Documentation**: Exposed at `/api/docs` with realistic request/response schemas.
- **Asynchronous Bulk Creation**: Processes batches of up to 100 orders concurrently in the background and returns a batch ID instantly.
- **Enforced Idempotency**: Strict checks on the client-provided `orderId` to prevent duplicate manifests.
- **Resilient Courier Communication**: Features automatic token dynamic refresh for authentication timeouts, and exponential backoff retries for transient HTTP failures.

## Tech Stack

- **Framework**: NestJS (v11.x)
- **Language**: TypeScript
- **Database / ORM**: PostgreSQL & TypeORM
- **APIs**: Swagger & Axios

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy the provided `.env.example` file in the root directory to a new file named `.env`, and customize it with your specific database and UrbaneBolt credentials:
```bash
cp .env.example .env
```
Refer to [env.example](file:///d:/learning/easyecom-assignment/.env.example) for the detailed list of required and optional configuration keys (including strict database configuration checks).

### 3. Run Database Migrations
Configure your PostgreSQL instance in `.env` and execute:
```bash
npm run migration:run
```

### 4. Start the Application
```bash
# Development (watch mode)
npm run start:dev

# Production build and run
npm run build
npm run start:prod
```

## Testing & Interacting with the API

You can test and run API requests against the unified platform using two convenient methods:

### Option A: Interactive Swagger Documentation (Recommended)
When the application is running, the interactive Swagger UI is available at:
👉 **http://localhost:3000/api/docs**

You can use the built-in "Try it out" feature to edit DTO payloads, run real requests, and visualize direct server and carrier responses dynamically from your browser.

### Option B: Postman Collection
A fully configured Postman collection is supplied in the root of the project:
👉 **[Logistics_Platform_Postman_Collection.json](file:///d:/learning/easyecom-assignment/Logistics_Platform_Postman_Collection.json)**

* **How to use**: Simply import the JSON file directly into your Postman Workspace.
* **Included requests**: Single Manifests (Mock & UrbaneBolt partners), Bulk Async manifest creations, Bulk progress status checks, tracking scans fetches, and cancellation request mappings.

## Unified API Endpoints

### 1. Manifest / Create Order
- **Method**: `POST`
- **URL**: `http://localhost:3000/api/v1/orders`
- **Payload Example**:
```json
{
  "courier_partner": "urbanebolt",
  "orderId": "ORD-TEST-1001",
  "declaredValue": 1500,
  "collectableValue": 0,
  "serviceType": "NDD",
  "payMode": "PPD",
  "pieces": 1,
  "weight": 1.2,
  "dimensions": { "height": 10, "length": 15, "breadth": 10 },
  "itemDescription": "E-Commerce Electronics",
  "itemQuantity": 1,
  "invoiceNumber": "INV-2026-001",
  "invoiceDate": "2026-06-01",
  "invoiceValue": 1500,
  "shipper": {
    "name": "Delhi Supplier WH", "email": "wh@supplier.com", "mobile": "9876543210",
    "address": "Bldg 4, Sector 15", "city": "Govindpura", "state": "BHOPAL", "country": "INDIA", "pincode": "122017"
  },
  "recipient": {
    "name": "Jitesh Kumar", "email": "jitesh@gmail.com", "mobile": "8320226438",
    "address": "Flat 302, Om Nagar", "city": "Surat", "state": "GUJRAT", "country": "INDIA", "pincode": "122001"
  }
}
```

### 2. Create Orders Bulk (Max 100, Async)
- **Method**: `POST`
- **URL**: `http://localhost:3000/api/v1/orders/bulk`
- **Payload Example**:
```json
{
  "orders": [
    {
      "courier_partner": "mockcourier",
      "orderId": "ORD-BULK-3001",
      "declaredValue": 900,
      "collectableValue": 0,
      "serviceType": "NDD",
      "payMode": "PPD",
      "pieces": 1,
      "weight": 1.0,
      "dimensions": { "height": 10, "length": 10, "breadth": 10 },
      "itemDescription": "Books Set",
      "itemQuantity": 2,
      "invoiceNumber": "INV-B-301",
      "invoiceDate": "2026-06-01",
      "invoiceValue": 900,
      "shipper": {
        "name": "Warehouse Delhi", "email": "wh@mail.com", "mobile": "7999642018",
        "address": "Okhla Phase 1", "city": "Govindpura", "state": "BHOPAL", "country": "INDIA", "pincode": "122017"
      },
      "recipient": {
        "name": "Ravi Sharma", "email": "ravi@mail.com", "mobile": "7999642018",
        "address": "Dwarka Sector 4", "city": "Surat", "state": "GUJRAT", "country": "INDIA", "pincode": "122001"
      }
    }
  ]
}
```
*Returns a batch ID instantly.*

### 3. Get Bulk Upload Progress
- **Method**: `GET`
- **URL**: `http://localhost:3000/api/v1/orders/bulk/:batchId`

### 4. Track Shipment / Scan History
- **Method**: `GET`
- **URL**: `http://localhost:3000/api/v1/orders/:orderId/track`

### 5. Cancel Shipment Booking
- **Method**: `POST`
- **URL**: `http://localhost:3000/api/v1/orders/:orderId/cancel`

---

## How to Add a New Courier Partner

Adding a new courier partner requires three steps under the strategy pattern:

### Step 1: Implement the CourierAdapter Interface
Create `src/couriers/adapters/delhivery.adapter.ts` and implement the standard operations:
```typescript
import { Injectable } from '@nestjs/common';
import { CourierAdapter, ShipmentResult, TrackingResult, CancellationResult } from '../interfaces/courier-adapter.interface';

@Injectable()
export class DelhiveryAdapter implements CourierAdapter {
  async createShipment(payload: any): Promise<ShipmentResult> {
    // Map normalized payload and execute POST request to Delhivery API
  }

  async trackShipment(awb: string): Promise<TrackingResult> {
    // Fetch and map scans history
  }

  async cancelShipment(awb: string): Promise<CancellationResult> {
    // Trigger cancellation API
  }
}
```

### Step 2: Register Delhivery in the Registry
Modify `src/couriers/courier.registry.ts` to inject and register your new adapter:
```typescript
import { DelhiveryAdapter } from './adapters/delhivery.adapter';

constructor(
  private readonly urbaneBoltAdapter: UrbaneBoltAdapter,
  private readonly mockCourierAdapter: MockCourierAdapter,
  private readonly delhiveryAdapter: DelhiveryAdapter,
) {
  this.register('urbanebolt', this.urbaneBoltAdapter);
  this.register('mockcourier', this.mockCourierAdapter);
  this.register('delhivery', this.delhiveryAdapter);
}
```

### Step 3: Add to Module Providers
Register `DelhiveryAdapter` under the `providers` list of `src/couriers/couriers.module.ts`.

Internal clients can now manifest shipments by passing `"courier_partner": "delhivery"` in the generic payloads.
