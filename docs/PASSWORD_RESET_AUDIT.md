# NEXORA Password Reset System — Root-Cause Audit

**Date:** 2026-12-22

## Executive Summary

The existing Forgot Password & Reset Password flow has the core token model (`PasswordResetToken` with SHA-256 hashing and expiration) and bcrypt password hashing, **but fails end-to-end because email delivery is not configured and errors are silently swallowed**, alongside several missing security and UX safeguards.

## Findings

| Area | Status | Finding | Severity |
| --- | --- | --- | --- |
| SMTP Configuration | **Broken / Missing** | `backend/.env` does not exist; `SMTP_HOST` defaults to `None`, so `send_password_reset_email()` skips delivery and only logs a message. | **Critical** |
| Email Delivery Error Handling | **Broken** | `send_password_reset_email()` catches all exceptions, logs the class name, and returns `None`. The API always reports success even if SMTP fails. | **Critical** |
| SSL/TLS & Sender Name | **Incomplete** | `email_service.py` only calls `starttls()` (breaks SSL port `465` providers), has no configurable `EMAIL_FROM_NAME`, and sends plain text only (no branded HTML email). | **High** |
| Token Verification Endpoint | **Missing** | No `POST /api/v1/auth/verify-reset-token` endpoint exists; `/reset-password` cannot validate a token on load or refresh. | **High** |
| Previous Token Invalidation | **Missing** | Requesting a new reset link does not invalidate older unused reset tokens for the same user. | **High** |
| Rate Limiting | **Missing** | `/forgot-password` and `/reset-password` have no per-IP or per-email throttling (flooding / brute-force risk). | **High** |
| Frontend `/forgot-password` | **Incomplete** | No error handling (network/429 errors become unhandled promise rejections), no resend cooldown timer. | **Medium** |
| Frontend `/reset-password` | **Incomplete** | No token check on mount, no password visibility toggle, no password strength indicator, no distinct invalid/expired/network states. | **Medium** |
| Password Policy & Hashing | **OK** | Uses `bcrypt` (`rounds=12`) via `hash_password()` and revokes all refresh tokens on successful reset. | OK |
| Token Storage | **OK** | Generates 48-byte URL-safe opaque token (`secrets.token_urlsafe(48)`) and stores only its SHA-256 hash. | OK |
| Reset URL Format | **OK** | Uses `{FRONTEND_BASE_URL}/reset-password?token={reset_token}`. | OK |

## Next Steps

1. Add `EMAIL_FROM_NAME`, `SMTP_USE_TLS`, `SMTP_USE_SSL`, and `PASSWORD_RESET_COOLDOWN_SECONDS` to `config.py`.
2. Upgrade `email_service.py` to support TLS & SSL, branded HTML + plain-text multipart emails, explicit delivery result, and zero secret/token logging.
3. Add `invalidate_user_password_reset_tokens()` to `UserRepository`, call it inside `request_password_reset()`, and add `verify_reset_token()` to `AuthService`.
4. Add Redis-backed rate limiting (with safe in-memory fallback) to `/forgot-password`, `/verify-reset-token`, and `/reset-password`.
5. Upgrade `ForgotPasswordPage.tsx` and `ResetPasswordPage.tsx` with full state handling, cooldown timer, visibility toggles, and strength feedback.
6. Write automated tests covering all core scenarios and verify both backend pytest and frontend production build.
