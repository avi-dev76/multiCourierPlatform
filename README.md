# Multi-Courier Integration Platform Backend

A production-grade, extensible backend logistics service built with Node.js, Express, MongoDB/Mongoose, Axios, and Swagger. The platform is architected to expose a unified, courier-agnostic API while orchestrating standard operations (manifests, tracking, cancellation, pincode validation) across multiple courier partners.

---

## 1. Project Overview
The platform acts as a smart proxy/orchestrator. It allows internal systems to manage shipments without knowing the proprietary schemas or UAT endpoint requirements of specific logistics operators like UrbaneBolt, Delhivery, or Shiprocket.

Key capabilities:
- **Adapter-Router (Strategy/Factory)** pattern for decoupling integration details.
- **Axios client with automatic OAuth token state management** stored in MongoDB.
- **Mandatory double-ended pincode serviceability validation** (shipper/pickup and consignee/delivery) before manifesting.
- **Concurrent batch processing** with full transactional and idempotency logging.
- **Append-only tracking logs** recording complete event travel history.

---

## 2. Technology Stack
- **Runtime**: Node.js (v20+)
- **Language**: TypeScript (strict mode enabled)
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ORM
- **HTTP Client**: Axios (with custom auth interceptors and retry handlers)
- **API Docs**: Swagger (`swagger-jsdoc` & `swagger-ui-express`)
- **Development Tooling**: `ts-node-dev` for live reloading

---

## 3. Setup Instructions

### Setup Guide

1. **Clone the repository:**
   ```bash
   git clone <repo-url>
   cd multi-courier-platform
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Configure Environment Variables:**
   - Copy the `.env.example` file to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Open `.env` and fill in your specific `MONGODB_URI` and courier credentials. Do not commit `.env` to version control.

### Project Run Guide

- **Development Mode** (auto-reloads on file changes):
  ```bash
  npm run dev
  ```
- **Production Mode** (compile TS to JS and run):
  ```bash
  npm run build
  npm start
  ```
- **Testing**:
  ```bash
  npm test
  ```

---

## 4. Environment Variables
Create a `.env` file in the root directory:
```env
# Server
PORT=3000
NODE_ENV=development

# Database
MONGODB_URI=mongodb://localhost:27017/multiCourier

# Courier Credentials (UrbaneBolt UAT)
URBANEBOLT_API_URL=https://uat.urbanebolt.in/api/v1
URBANEBOLT_USERNAME=your_username@example.com
URBANEBOLT_PASSWORD=your_password_here
```

---

## 5. How UrbaneBolt Authentication Works
1. When any request is sent to the UrbaneBolt client, the request interceptor checks the `CourierTokens` collection.
2. If a valid token exists and has more than 5 minutes before expiration, it is injected into the headers: `Authorization: Bearer <token>`.
3. If no token exists or it is expired:
   - The client fetches a new token: `POST /api/v1/auth/getToken/` sending the username and password from `.env`.
   - The token and its calculated expiration timestamp are saved back to MongoDB.
4. If a request returns a `401 Unauthorized` response (due to an unexpected token revocation):
   - The response interceptor intercepts it, requests a fresh token, persists it, and retries the request exactly once.

---

## 6. Pincode Validation Flow
Pincode validation is mandatory and must succeed for both pickup (shipper) and delivery (customer) pincodes before any manifest is booked:

### Single Order Pincode Validation
1. Calls `GET /api/v1/location/pincodes/?pincodes={shipperPincode},{customerPincode}`.
2. If both pincodes are present in the response and marked active/serviceable, the validation succeeds and the manifest API is invoked.
3. If not serviceable, it throws a `ServiceabilityError` (HTTP 400) immediately without calling the manifest API.

### Bulk Order Pincode Validation (Single Bulk Call Optimization)
1. For a batch of up to 100 orders, the system extracts all unique pincodes (shipper + customer).
2. Performs a **single bulk API query** `GET /api/v1/location/pincodes/?type=ex` to load all serviceable pincodes.
3. Maps serviceability in memory and checks each order. Any order containing an unserviceable pincode is failed early in the response payload.

---

## 7. Unified API Documentation
Clients interact using a unified, courier-agnostic payload.

### Single Order Creation
- **Endpoint**: `POST /api/v1/orders`
- **Request Body Example**:
  ```json
  {
    "orderNumber": "ORD-12345",
    "courier_partner": "urbanebolt",
    "customer_name": "Jane Smith",
    "customer_mobile": "9876543210",
    "customer_email": "jane@example.com",
    "delivery_address": "Flat 304, Green Towers, Surat",
    "customer_city": "Surat",
    "customer_state": "GUJRAT",
    "customer_pincode": "122001",
    "customer_country": "INDIA",
    "shipper_name": "Alpha Traders",
    "shipper_mobile": "9425018023",
    "shipper_email": "shipper@alpha.com",
    "shipper_address": "Sector 4, Bhopal",
    "shipper_city": "Bhopal",
    "shipper_state": "BHOPAL",
    "shipper_pincode": "122001",
    "shipper_country": "INDIA",
    "weight": 1.2,
    "length": 15,
    "width": 12,
    "height": 10,
    "declared_value": 1500,
    "collectable_value": 1500,
    "pay_mode": "COD"
  }
  ```
  **Response Example**:
  ```json
  {
    "success": true,
    "data": {
      "orderId": "MCP-20260605-000001",
      "awbNumber": "200000006648",
      "routeCode": "GGN/DLHH",
      "shippingLabel": "https://api.uat.urbanebolt.in/api/v1/services/print-label/...",
      "status": "CREATED"
    },
    "is_duplicate": false
  }
  ```

### Bulk Order Creation
- **Endpoint**: `POST /api/v1/orders/bulk`
- **Request Body**: `{ "orders": [ ... ] }` (array of up to 100 orders).

### Shipment Tracking
- **Endpoint**: `GET /api/v1/orders/{orderId}/track`
- Uses the internal platform `orderId` (e.g. `MCP-...`) returned during creation.

### Shipment Cancellation
- **Endpoint**: `POST /api/v1/orders/{orderId}/cancel`
- **Response Example**:
  ```json
  {
    "success": true,
    "message": "Order 'MCP-20260605-000004' was successfully cancelled.",
    "successResponse": [
      {
        "orderNumber": "UATTESTUEBCUS00188",
        "awb": "200000006651",
        "message": "Cancelled"
      }
    ],
    "failureResponse": []
  }
  ```

---

## 8. Bulk Order Processing Strategy
Our bulk order endpoint implements concurrent execution using `Promise.allSettled()`.
- **Concurrent Processing**: Calls to pincode checks and manifest creations occur concurrently.
- **Partial Success Management**: A `207 Multi-Status` is returned if some orders fail validation or manifest while others succeed. The response maps each `order_id` to its success state or failure reason.
- **Idempotency**: Checked at the database level on `order_id` prior to processing.
- **Single Bulk Pincode Query**: Pincodes are checked in a single network trip at the start of the batch to remain responsive.

---

## 9. Error Handling Approach
A centralized error handling middleware catches all errors and maps them to a single, normalized JSON envelope:
```json
{
  "success": false,
  "error": {
    "code": "COURIER_SERVICEABILITY_ERROR",
    "message": "One of the pincodes (shipper: 122001, customer: 999999) is not serviceable by UrbaneBolt.",
    "details": null
  }
}
```

Standardized Error Codes:
- `VALIDATION_ERROR` (HTTP 400)
- `UNSUPPORTED_COURIER` (HTTP 400)
- `COURIER_SERVICEABILITY_ERROR` (HTTP 400)
- `COURIER_INTEGRATION_ERROR` (HTTP 502)
- `ORDER_ALREADY_EXISTS` (HTTP 409)
- `NOT_FOUND` (HTTP 404)
- `INTERNAL_SERVER_ERROR` (HTTP 500)

---

## 10. Swagger UI
Interactive API documentation is served via Swagger UI at:
👉 `http://localhost:3000/api-docs`

---

## 11. How to Add a New Courier (Step-by-Step)
To integrate another courier (e.g. `delhivery`):
1. **Create the Client**: In `src/couriers/delhivery/`, create `delhivery.client.ts` to manage auth credentials and HTTP configuration.
2. **Create the Mapper**: Create `delhivery.mapper.ts` to map internal DTOs to/from Delhivery payload fields.
3. **Create the Pincode Service**: Create `delhivery.pincode.ts` to call Delhivery's serviceability APIs.
4. **Implement Adapter**: Create `DelhiveryAdapter.ts` implementing `CourierProvider`.
5. **Register Adapter**: Register it in `src/couriers/CourierRouter.ts`:
   ```typescript
   this.providers.set('delhivery', () => new DelhiveryAdapter());
   ```
6. **No other changes** are needed in routes, controllers, or database schemas.

---

## 12. Assumptions and Trade-offs
- **Fail Closed on Pincodes**: If the UAT Pincode API throws an error during checks, we fail the order early rather than risking an unserviceable manifest booking.
- **Stale Tracking Updates on Fail**: If the tracking API is down during status checks, we return the cached database status with a warning block instead of crashing the client request.
