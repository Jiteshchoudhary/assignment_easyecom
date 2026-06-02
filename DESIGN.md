# Technical Design Spec: Multi-Courier Integration Platform

This document outlines the system architecture, data models, integration patterns, and production resilience features for the Multi-Courier Integration Platform. The goal of this system is to provide a single, unified interface for manifesting shipments, tracking packages, and managing cancellations across multiple third-party logistics (3PL) carriers (e.g., UrbaneBolt).

---

## 1. Decoupled Carrier Architecture

Logistics providers have highly divergent API protocols, request payloads, and authentication mechanisms. To prevent third-party carrier interfaces from leaking into our core business logic, the platform uses an interface-driven approach.

```mermaid
graph TD
    Client[API Consumer] -->|Generic JSON| Controller[OrdersController]
    Controller -->|Input DTO| Service[OrdersService]
    Service -->|Abstract Requests| Registry[CourierRegistry]
    Registry -->|Dynamic Strategy| Adapter[CourierAdapter Interface]
    Adapter -->|Implements| UrbaneBolt[UrbaneBoltAdapter]
    Adapter -->|Implements| Mock[MockCourierAdapter]
    Service -->|Data Access| Repo[OrdersRepository]
    Repo -->|ORM| DB[(Database)]
```

### Interface & Strategy Resolution
Every carrier integration implements the strict [CourierAdapter](file:///d:/learning/easyecom-assignment/src/couriers/interfaces/courier-adapter.interface.ts#L34-L38) interface:

```typescript
export interface CourierAdapter {
  createShipment(payload: any): Promise<ShipmentResult>;
  trackShipment(awb: string): Promise<TrackingResult>;
  cancelShipment(awb: string): Promise<CancellationResult>;
}
```

* **Dynamic Strategy Selection**: The `CourierRegistry` holds instantiations of these adapters. When an order creation request hits `OrdersService`, the service retrieves the corresponding adapter dynamically:
  ```typescript
  const adapter = this.courierRegistry.getAdapter(dto.courier_partner);
  ```
* **Extensibility**: Adding a new logistics partner (e.g., Delhivery, BlueDart) requires writing a new class implementing `CourierAdapter` and registering it in the registry. The core `OrdersService` remains entirely untouched.

### Decoupled Data Layer
* **Data Access (Repository Pattern)**: Low-level SQL and TypeORM interactions are fully isolated inside `OrdersRepository` and `BulkBatchRepository`. The `OrdersService` remains a pure orchestration layer.
* **Contract Mapping**: External-facing JSON structures are decoupled from internal database schemas. The database entity representations and downstream request formats are mapped inside the adapters and repositories, preventing schema changes from breaking downstream APIs.

---

## 2. Production Configuration & Startup Validation

To ensure the platform is production-grade, we do not read environment variables using raw string lookups (e.g. `process.env` or `configService.get()`) scattered across our code. Instead, we use a validated, typed configuration service.

* **Fail-Fast Startup Validation**: We use `class-validator` and `class-transformer` at startup inside [env.validation.ts](file:///d:/learning/easyecom-assignment/src/config/env.validation.ts). If any critical key (such as database credentials or UrbaneBolt passwords) is omitted or misconfigured in `.env`, the NestJS container immediately crashes on boot, preventing corrupted state at runtime.
* **Strongly-Typed AppConfigService**: The application injects [AppConfigService](file:///d:/learning/easyecom-assignment/src/config/app-config.service.ts) to read config configurations. This provides complete IDE autocompletion and compile-time safety (e.g. accessing `appConfig.urbaneBolt.baseUrl` instead of `configService.get('URBANEBOLT_BASE_URL')`).

---

## 3. Database Schema Design

The persistence layer consists of three tables mapped using TypeORM:

```mermaid
erDiagram
    orders {
        uuid id PK
        string orderId UK "Enforces Idempotency"
        string courierPartner
        string courierOrderId
        string awb "Indexed"
        string status
        simple-json requestPayload
        simple-json responsePayload
        timestamp createdAt
        timestamp updatedAt
    }
    tracking_histories {
        int id PK
        string orderId FK
        string awb
        string status
        simple-json rawPayload
        timestamp timestamp
    }
    bulk_batches {
        uuid id PK
        int totalOrders
        int processedOrders
        string status
        simple-json results
        timestamp createdAt
        timestamp updatedAt
    }
    orders ||--o{ tracking_histories : tracks
```

1. **`orders`**: Stores the shipment manifest metadata, AWB tracking numbers, current status, and maps raw carrier request/response payloads as `json/simple-json` for complete audit trails.
2. **`tracking_histories`**: An append-only ledger that records tracking events chronologically as packages move through different carrier transit hubs.
3. **`bulk_batches`**: Tracks progress status and response results for asynchronous bulk manifesting jobs.

---

## 4. Bulk Processing & System Resilience

### High-Throughput Bulk Processing
When a client requests a bulk shipment manifest (up to 100 orders), synchronous execution would cause API timeouts and freeze the Node.js event loop.
* **Asynchronous Execution**: The endpoint `POST /orders/bulk` immediately saves a batch record as `PENDING` and returns a `batchId` to the client.
* **Controlled Concurrency (Chunking)**: To prevent socket exhaustion or getting rate-limited by external carrier APIs, a background runner processes the batch in concurrent chunks of 10 using `Promise.allSettled`.
* **Idempotency**: The background worker performs deep duplicates checking against incoming `orderId` values both locally within the batch array and globally against the database before making carrier API requests.

### Integration Self-Healing & Resilience
Our carrier adapter layer contains built-in self-healing policies to cope with transient external network errors:
* **Session Cache & Lazy Re-Authentication**: Token requests are expensive. The `UrbaneBoltAdapter` caches its Bearer token in-memory. If the token expires or becomes invalid, the request interceptor detects a `401 Unauthorized` response, clears the cached token, requests a new one from `/auth/getToken/`, and transparently retries the original carrier call without client-side interruption.
* **Exponential Backoff**: Transient gateway timeouts (`5xx` errors) and TCP socket drops trigger automatic retries spaced out using exponential backoff (e.g. `2s -> 4s -> 8s`) before failing the request.
* **Secure Error Boundaries**: To protect our system internals, raw stack traces or HTML error dumps from 3PL carriers are intercepted and mapped into unified internal error structures and generic codes (e.g. `COURIER_API_ERROR`).

---

## 5. Architectural Trade-offs

* **In-Memory Chunking vs. Dedicated Message Brokers (Redis/RabbitMQ)**:
  * *Trade-off*: We used NestJS background promises rather than a heavy Redis-backed worker.
  * *Rationale*: This avoids external infrastructure dependencies, making local testing and deployments straightforward out-of-the-box.
  * *Risk & Mitigation*: If the Node.js process crashes, in-memory queue states are lost. To mitigate this, batch progress is updated in real-time in the database, allowing self-healing recovery processes to restart pending batches on server boot.
* **Reactive Tracking Updates vs. Continuous Cron Polling**:
  * *Trade-off*: Tracking scans are updated dynamically when a user queries the order's status, rather than running a background cron worker that continuously polls the carrier APIs.
  * *Rationale*: Dramatically reduces external API billing costs and saves bandwidth.
  * *Risk & Mitigation*: Data could get stale if a user doesn't query it. However, once an order reaches a terminal state (e.g. `DELIVERED` or `CANCELLED`), the system caches the status and locks further tracking requests, ensuring we never query carrier APIs for completed shipments.

