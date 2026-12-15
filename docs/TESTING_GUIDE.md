# Testing Guide

## Backend Automated Tests (Pytest)
All tests run against an isolated in-memory SQLite database (`TestingConfig`) with rate limiting disabled and deterministic seed data:

```bash
.venv/bin/pytest -v --cov=app
```

### Covered Scenarios
- Dealership registration, duplicate email rejection, Dealer ID generation
- Login, invalid credentials, JWT expiration (`TOKEN_EXPIRED`)
- Refresh token rotation and logout revocation
- Role-based access control (`PENDING_DEALER` vs `VERIFIED_DEALER` vs `SUPER_ADMIN`)
- Admin verification & account suspension
- Physical bike CRUD, duplicate chassis/engine rejection, serial masking for non-owners
- Image upload extension/MIME/size validation
- Cross-dealer search, filtering, sorting, and pagination
- Inquiry lifecycle and participant permissions
- Full transfer lifecycle (`REQUESTED -> APPROVED -> IN_TRANSIT -> COMPLETED`), atomic ownership handoff, `X-Idempotency-Key` replay, cancellation reservation release, and dispute halt
- Real-time analytics and deterministic matching/pricing suggestions

## Frontend Build Verification
```bash
cd frontend
npm run build
```
