# Architectural Design Document: Multi-Courier Integration Platform

This document describes the architectural layout, core design patterns, database schemas, and critical engineering decisions applied to the Multi-Courier Integration Platform.

---

## 1. Architectural Style and Layered Design

The application follows a clean, decoupled **Layered Architecture** alongside a **Domain-Driven Interface Design**. This separation guarantees that transportation/courier logic, API exposure, database structure, and core business policies are isolated from each other.

```
                  ┌──────────────────────┐
                  │    HTTP Requests     │
                  └──────────┬───────────┘
                             ▼
                  ┌──────────────────────┐
                  │    Express Routes    │
                  └──────────┬───────────┘
                             ▼
                  ┌──────────────────────┐
                  │   OrderController    │  ◄── Input Validation / Payload Checks
                  └──────────┬───────────┘
                             ▼
                  ┌──────────────────────┐
                  │     OrderService     │  ◄── Business Workflows / Pincode Pre-validation
                  └────┬───────────┬─────┘
                       │           │
                       ▼           ▼
          ┌───────────────┐     ┌──────────────────────┐
          │OrderRepository│     │    CourierRouter     │  ◄── Resolves provider adapters
          └───────┬───────┘     └──────────┬───────────┘
                  │                        ▼
                  │             ┌──────────────────────┐
                  │             │   CourierProvider    │  ◄── Unified Interface DTO
                  │             └──────────┬───────────┘
                  │                        ▼
                  │             ┌──────────────────────┐
                  │             │  UrbaneboltAdapter   │  ◄── Strategy concrete implementer
                  │             └──────────┬───────────┘
                  │                        ▼
                  │             ┌──────────────────────┐
                  │             │  UrbaneboltClient    │  ◄── Custom Axios w/ DB auth token cache
                  │             └──────────────────────┘
                  ▼
         ┌──────────────────┐
         │     MongoDB      │  ◄── Collections: Orders, TrackingHistory, CourierTokens
         └──────────────────┘
```

---

## 2. Core Design Patterns

### A. Strategy Pattern (CourierProvider)
The interface `CourierProvider` acts as the strategy contract. Different courier integrations implement this interface. The client (e.g. `OrderService`) interacts solely with `CourierProvider` and remains completely agnostic to courier-specific implementations.

### B. Factory Registry Pattern (CourierRouter)
The `CourierRouter` factory class acts as the centralized registry mapping names (e.g., `"urbanebolt"`) to their respective strategy class instances. New couriers are registered dynamically by name, facilitating a plug-and-play architecture.

### C. Data Mapper Pattern (urbanebolt.mapper)
To ensure that external courier-specific naming conventions (like `consName`, `shprAddressType`, etc.) do not leak into our core application layers, we use dedicated Mapper classes. The mapper isolates translation logic from the integration transport layers.

---

## 3. Database Schema Design

Three collections are maintained in MongoDB:

### A. Orders (`orders` collection)
Holds the source of truth for shipment states. An internal atomic sequence generates a unique `orderId` (e.g. `MCP-YYYYMMDD-00001`) to enforce application-wide idempotency decoupled from client constraints.
- `orderId` (String, unique, indexed) - Platform specific ID
- `orderNumber` (String, indexed) - Client's reference ID
- `courier_partner` (String, indexed)
- `status` (String, indexed)
- `tracking_id` (String, indexed)
- Shipper & Consignee details (Strings)
- Package dimensions & financial values (Numbers)
- `courier_request_payload` & `courier_response_payload` (Mixed / Audit logs)

### B. TrackingHistory (`trackinghistories` collection)
An append-only database table tracking the complete physical movement and state changes of a shipment over time.
- `orderId` (String, indexed)
- `awbNumber` (String, indexed)
- `status` (String, indexed)
- `raw_payload` (Mixed / Audit logs)

### C. CourierTokens (`couriertokens` collection)
Stores persistent access tokens for partner integrations. The database cache minimizes external authentication round-trips.
- `courier` (String, unique, indexed)
- `token` (String)
- `expiresAt` (Date)

---

## 4. Key Technical Decisions and Trade-offs

### 1. Persistent DB-Stored Tokens
- **Decision**: Authenticated JWTs are cached in MongoDB (`CourierToken` model) instead of memory.
- **Reason**: In horizontal-scaling or multi-instance load-balanced production clusters, memory caching leads to race conditions and excessive `getToken` API requests. Persistent database caching ensures all server instances share the same session token.

### 2. Double-Ended Pincode Pre-validation
- **Decision**: Always query and check both pickup and delivery pincodes before calling the manifest API.
- **Reason**: Booking a shipment with an invalid pickup or delivery pincode causes shipments to get stuck in "Manifested / NDR" states, incurring administrative charges. Validation at the gateway level prevents these charges.

### 3. Fail-Closed Error Strategy
- **Decision**: In case of integration failures or service timeouts during pincode checks, we treat the pincode as unserviceable (fail-closed).
- **Reason**: While failing-open might allow successful orders, it runs the risk of generating unserviceable labels that must be cancelled manually, degrading customer experience.
