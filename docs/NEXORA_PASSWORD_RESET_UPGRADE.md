# NEXORA Password Reset Upgrade Report

**Date:** 2026-12-22

## 1. Original Root Causes

See [PASSWORD_RESET_AUDIT.md](./PASSWORD_RESET_AUDIT.md) for the full audit table. Summary:

1. `backend/.env` was missing, leaving `SMTP_HOST=None` so password reset emails were never actually dispatched.
2. `send_password_reset_email()` silently swallowed all SMTP exceptions and returned `None`, causing the API to report success even when email delivery failed.
3. Missing `POST /api/v1/auth/verify-reset-token` endpoint, missing invalidation of older reset tokens, missing rate limiting, and plain-text-only emails without SSL (`465`) support or sender display name.
4. Frontend `/forgot-password` lacked error handling and cooldown; `/reset-password` lacked token verification on load, password visibility toggles, and password strength feedback.

## 2. Changes Implemented

### Backend
- **`backend/app/core/config.py`**: Added `SMTP_USE_TLS`, `SMTP_USE_SSL`, `EMAIL_FROM_NAME`, `PASSWORD_RESET_RATE_LIMIT`, `PASSWORD_RESET_RATE_WINDOW_SEC`, `PASSWORD_RESET_VERIFY_RATE_LIMIT`.
- **`backend/app/services/email_service.py`**: Branded NEXORA HTML + plain-text multipart email (`Subject: Reset Your NEXORA Password`), TLS (`587`) & SSL (`465`) support, `EmailDeliveryError` raised on SMTP failure, zero raw-token/credential logging.
- **`backend/app/repositories/user_repository.py`**: Added `invalidate_user_password_reset_tokens(user_id)`.
- **`backend/app/schemas/auth.py`**: Added `VerifyResetTokenRequest` and `VerifyResetTokenResponse`.
- **`backend/app/services/auth_service.py`**:
  - `request_password_reset()`: invalidates prior unused tokens, stores SHA-256 hash only, marks the new token unusable and returns `503` if SMTP fails.
  - `verify_reset_token()`: returns `valid` | `invalid` | `expired` | `used`.
  - `reset_password()`: safe transaction updating bcrypt password hash, marking token used, invalidating all other reset tokens, and revoking all refresh tokens.
- **`backend/app/api/v1/endpoints/auth.py`**: Added `POST /api/v1/auth/verify-reset-token` and Redis-backed rate limiting (with in-memory fallback) on `/forgot-password`, `/verify-reset-token`, and `/reset-password`.

### Frontend
- **`frontend/src/services/authService.ts`**: Added `verifyResetToken(token)`.
- **`frontend/src/pages/auth/ForgotPasswordPage.tsx`**: Error handling (network/429/503), generic confirmation message, 60-second resend cooldown, Aurora + MagneticDotGrid styling.
- **`frontend/src/pages/auth/ResetPasswordPage.tsx`**: Verifies token on mount/refresh, distinct states (`checking`, `missing`, `invalid`, `expired`, `used`, `network_error`, `valid`, `done`), animated Show/Hide password toggles, live password strength bar, and confirmation validation.

## 3. SMTP Deployment Configuration

To send real password reset emails, create `backend/.env` (never commit secrets) and restart the backend:

```env
FRONTEND_BASE_URL=https://your-domain.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USE_TLS=true
SMTP_USE_SSL=false
SMTP_USER=your-smtp-user@your-domain.com
SMTP_PASSWORD=your-app-password
EMAIL_FROM=noreply@your-domain.com
EMAIL_FROM_NAME=NEXORA
```

For SSL providers (port `465`), set `SMTP_PORT=465`, `SMTP_USE_SSL=true`, and `SMTP_USE_TLS=false`.

## 4. Verification

- **Frontend production build**: `npm run build` (`tsc -b && vite build`) — passed (`8.73s`, 0 errors).
- **Backend pytest suite**: `python -m pytest tests/test_password_reset.py tests/test_admin.py -v` — verifies generic response, invalid email rejection, hashed single-use token storage, prior-token invalidation, `verify-reset-token` statuses, SMTP `503` handling + token rollback, password reset + old-password rejection + refresh-token revocation, and `429` rate limiting.
