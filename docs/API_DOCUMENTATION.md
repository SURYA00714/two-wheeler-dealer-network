# REST API Documentation (`/api/v1`)

All endpoints return structured errors:
`{ "error": { "code": "...", "message": "...", "details": ... } }`

## Health
- `GET /api/v1/health` — Public health & database check (`200 OK`).

## Authentication (`/api/v1/auth`)
- `POST /auth/register` — Register dealership (`PENDING_DEALER`). Returns `201`.
- `POST /auth/login` — Authenticate with `dealer_id` + `password`. Returns `access_token`, `refresh_token`, and sets `HttpOnly` refresh cookie.
- `POST /auth/refresh` — Rotate refresh token (from JSON body or `HttpOnly` cookie).
- `POST /auth/logout` — Revoke refresh token and clear cookie.
- `GET /auth/me` — Authenticated dealer profile (`JWT`).

## Dealers (`/api/v1/dealers`)
- `GET /dealers/me` — Own profile (`JWT`).
- `PUT /dealers/me` — Update own profile (`JWT`).
- `GET /dealers` — Search verified dealers (`VERIFIED_DEALER`, query: `q`, `city`, `state`, `page`, `per_page`).
- `GET /dealers/{id}` — Verified dealer profile (`VERIFIED_DEALER`).

## Admin (`/api/v1/admin`)
- `GET /admin/dealers/pending` — List pending dealerships (`SUPER_ADMIN`).
- `POST /admin/dealers/{id}/verify` — `{ "decision": "VERIFIED" | "REJECTED", "notes" }` (`SUPER_ADMIN`).
- `POST /admin/dealers/{id}/suspend` — `{ "account_status": "ACTIVE" | "SUSPENDED", "reason" }` (`SUPER_ADMIN`).

## Inventory (`/api/v1/bike-models`, `/api/v1/bikes`)
- `POST /bike-models`, `GET /bike-models`
- `POST /bikes` — Add physical unit (`VERIFIED_DEALER`).
- `GET /bikes` — Search network inventory (`own_only`, `manufacturer`, `model`, `variant`, `colour`, `engine_capacity_min`, `engine_capacity_max`, `price_min`, `price_max`, `city`, `state`, `sort`, `page`, `per_page`).
- `GET /bikes/{id}` — Vehicle details (chassis/engine masked unless owner or `SUPER_ADMIN`).
- `PUT /bikes/{id}` — Update owned vehicle.
- `DELETE /bikes/{id}` — Archive owned vehicle (`SOLD_OR_REMOVED`).
- `POST /bikes/{id}/photos` — Multipart `photos` upload (`png`, `jpg`, `jpeg`, `webp`, max 5MB) with `image_side` (`FRONT` | `BACK` | `LEFT` | `RIGHT`). Upserts per side.
- `DELETE /bikes/{id}/photos/{side}` — Remove an individual side photograph.
- `POST /bikes/{id}/publish` — Publish a `DRAFT` vehicle after verifying all 4 side photographs (`FRONT`, `BACK`, `LEFT`, `RIGHT`) exist.

## Inquiries (`/api/v1/inquiries`)
- `POST /inquiries` — `{ "bike_id", "message" }`.
- `GET /inquiries` — Query: `direction=sent|received|all`, `status`.
- `GET /inquiries/{id}`
- `POST /inquiries/{id}/respond` — `{ "action": "REPLY" | "ACCEPT" | "REJECT" | "CLOSE", "reply_message" }`.

## Transfers (`/api/v1/transfers`)
Supports `X-Idempotency-Key` header on all mutating endpoints.
- `POST /transfers` — `{ "bike_id", "proposed_price", "request_notes" }`.
- `GET /transfers` — Query: `direction=incoming|outgoing|all`, `status`.
- `GET /transfers/{id}` — Transfer details + `history` timeline.
- `POST /transfers/{id}/approve` — Source dealer approves & reserves bike.
- `POST /transfers/{id}/reject` — Source dealer rejects.
- `POST /transfers/{id}/dispatch` — Source dealer dispatches (`IN_TRANSIT`).
- `POST /transfers/{id}/receive` — Destination dealer confirms receipt (atomic ownership transfer).
- `POST /transfers/{id}/cancel` — Cancels & releases reservation if `APPROVED`.
- `POST /transfers/{id}/dispute` — Flags `DISPUTED` during `IN_TRANSIT`.

## Analytics & Matching
- `GET /analytics/dashboard`
- `GET /analytics/inventory`
- `GET /analytics/transfers`
- `POST /matching/bikes`
- `GET /matching/pricing-suggestion/{bike_id}`
