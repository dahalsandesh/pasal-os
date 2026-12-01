# PasalOS System Architecture

## 1. Real-Time Mobile-to-Web Bridge (Redis-Free)

```text
[PasalOS Android] ──(JWT + Barcode)──▶ POST /api/v1/scans/push/
                                               │
                                               ▼
                                   Resolve Product + Stock
                                               │
                                               ▼
                             PostgreSQL NOTIFY pasal_session_<id>
                                               │
                                               ▼
[Web POS Browser] ◀──(SSE text/event-stream)── GET /api/v1/sessions/:id/stream
```

- **Zero Redis dependency:** PostgreSQL handles persistent audit (`ScanEvent`) AND real-time pub/sub (`LISTEN/NOTIFY`), keeping production RAM usage minimal on low-cost VPS hosts.
- **Standalone Mobile Operation:** If a shop has no PC, the exact same `PasalOS Android` app calls `/products/lookup/`, `/sales/checkout/`, and `/stock-in/` directly with zero dependency on an active Web POS session.

## 2. Pharmacy FEFO & Cost Snapshot Model

1. On `StockIn`, Pharmacy items with batch metadata create a `ProductBatch(batchNumber, expiryDate, quantityRemaining, costPrice)` and increment `Product.totalStock`.
2. On `POST /api/v1/sales/checkout/`, rows are locked inside `prisma.$transaction` (`SELECT ... FOR UPDATE`):
   - `PHARMACY` selects batches ordered by `expiryDate ASC` where `expiryDate >= CURRENT_DATE` and `quantityRemaining > 0`.
   - Each consumed slice writes a `SaleItemAllocation(batchId, quantity, unitCost)` so **Cost of Goods Sold (COGS)** is exact even across multiple batches at different supplier prices, and **atomic `POST /api/v1/sales/:id/void/`** restores the exact same batches.
   - `SaleItem.unitCost` and `SaleItem.unitPrice` are frozen permanently at billing time.
