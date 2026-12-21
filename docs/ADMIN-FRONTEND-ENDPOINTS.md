# Admin Frontend — Endpoints oficiales

Base: `{apiUrl}/api` · Header: `Authorization: Bearer {token}`

Documentación alineada con backend P2 (2026-07).

## Auth y búsqueda

```
POST   /auth/admin/login
GET    /admin/users/me
GET    /admin/users/search?q=&roleId=&statusId=&take=20
GET    /admin/businesses/search?q=&country=&city=&categoryId=&status=&ciervoId=&page=&pageSize=
```

## Contenido

```
GET    /admin/services|events|promotions|discounts     ?businessId=&businessCiervoId=&q=&page=&pageSize=&fromDate=&toDate=
GET    /admin/products                                   ?businessId=&businessCiervoId=&q=&page=&pageSize=
GET    /admin/approvals/pending                          → items[] con resourceType, resourceName, business
GET    /admin/moderation/pending
GET    /admin/business-content-audit                     ?businessId=&businessCiervoId=&country=&city=
GET    /businesses/{businessId}/events                   ?onlyUpcoming=true   ← OFICIAL
GET    /events?clubId=                                   ← LEGACY (no usar)
```

## Kids y Family Payments

```
GET    /admin/kids/cards|approvals                       ?page=&pageSize=&guardianCiervoId=&childCiervoId=&q=
GET    /admin/family-payments/cards|payments|approvals|audit-logs
```

## Vakupli

```
GET    /admin/vakupli/groups                             ?page=&pageSize=&createdByCiervoId=&code=&status=
GET    /admin/vakupli/groups/{id}/contributions
```

## Financiero

```
GET    /admin/payment-intents|payment-intents/{id}
GET    /admin/payments/transactions                      → user + business summaries
GET    /admin/receipts|receipts/{id}|receipts/{id}/pdf
GET    /admin/financial-history                          ?userId= | ?ciervoId= | ?q=
GET    /admin/financial-history/global                   ?page=&pageSize=&dateFrom=&dateTo=&type=
GET    /admin/payment-requests|payment-approvals
GET    /admin/financial-audit/logs
GET    /admin/dashboard/monetization
```

## Ads, bonos, chat, QR

Ver contrato completo: `docs/QR-API-CONTRACT.md`

```
GET    /qr/types                                          JWT · catálogo oficial
POST   /qr/resolve                                        anónimo · { raw } → channel
POST   /qr/generate|validate|redeem
GET    /qr/{id}
GET    /payments/qr/{token}
POST   /businesses/{id}/payment-qrs                       QR mostrador ciervo://pay/qr/...
GET    /admin/qr/scans                                   ?page=&pageSize=&businessCiervoId=&userCiervoId=&dateFrom=&dateTo=
GET    /businesses/{id}/qr-scans
GET    /staff/qr-scans/me
```

Auto-QR al crear: tickets evento, reservas, cupones, beneficios → `qrId`, `qrToken`, `qrPayload` (+ `publicCode` en reservas).

```
GET    /admin/bonuses                                    ?businessId=&businessCiervoId=
GET    /admin/ads/campaigns|ads/payments
GET    /admin/chat/buttons                               [GET|POST|PUT|DELETE /{buttonKey}]
GET    /admin/secure-shipments
GET    /admin/favorite-businesses/stats
```

## Filtros comunes

`page`, `pageSize`, `businessId`, `businessCiervoId`, `userId`, `userCiervoId`, `ciervoId`, `q`, `dateFrom`, `dateTo`, `status`, `type`

## DTOs

| DTO | Campos |
|-----|--------|
| AdminUserSummaryDto | userId, ciervoId, fullName |
| AdminBusinessSummaryDto | businessId, ciervoId, name, ownerName |
| AdminChildSummaryDto | childProfileId, ciervoId, fullName, guardianCiervoId |

Campos planos alternativos: `businessName`, `businessCiervoId`, `childFullName`, `receiptUrl`, `pdfUrl`
