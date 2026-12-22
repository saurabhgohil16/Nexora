from email.message import EmailMessage
from email.utils import formataddr
import html
import smtplib
import ssl

import httpx

from app.core.config import settings
from app.core.logging import logger


class EmailDeliveryError(RuntimeError):
    """Raised when an SMTP provider fails to accept or deliver an email."""


def _build_reset_html(reset_url: str, expire_minutes: int) -> str:
    safe_url = html.escape(reset_url, quote=True)
    return f"""<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#080B0A;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#E2E8F0;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#0E1513;border:1px solid rgba(16,185,129,0.28);border-radius:20px;padding:36px 32px;">
            <tr>
              <td style="padding-bottom:24px;">
                <span style="display:inline-block;font-size:18px;font-weight:700;letter-spacing:0.12em;color:#10B981;">NEXORA</span>
              </td>
            </tr>
            <tr>
              <td>
                <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:600;color:#FFFFFF;">Reset your password</h1>
                <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#94A3B8;">
                  We received a request to reset the password for your NEXORA account.
                  Click the button below to choose a new password. This link expires in
                  <strong style="color:#E2E8F0;">{expire_minutes} minutes</strong> and can only be used once.
                </p>
                <a href="{safe_url}" style="display:inline-block;background-color:#10B981;color:#04120D;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:10px;">
                  Reset Password
                </a>
                <p style="margin:24px 0 8px 0;font-size:12px;color:#64748B;">
                  If the button does not work, copy and paste this link into your browser:
                </p>
                <p style="margin:0 0 24px 0;font-size:12px;word-break:break-all;color:#34D399;">
                  {safe_url}
                </p>
                <hr style="border:none;border-top:1px solid rgba(255,255,255,0.08);margin:24px 0;" />
                <p style="margin:0;font-size:12px;line-height:1.5;color:#64748B;">
                  If you did not request a password reset, you can safely ignore this email.
                  Your password will remain unchanged.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>"""


def _send_via_resend(*, to_email: str, subject: str, text_body: str, html_body: str) -> bool:
    """Dispatch email via Resend HTTPS API (port 443 — works on Render Free Tier)."""
    from_header = formataddr((settings.EMAIL_FROM_NAME, settings.EMAIL_FROM))
    try:
        response = httpx.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "from": from_header,
                "to": [to_email],
                "subject": subject,
                "text": text_body,
                "html": html_body,
            },
            timeout=15.0,
        )
        if response.status_code >= 400:
            logger.error(
                "Resend API rejected password reset email (status=%s).",
                response.status_code,
            )
            raise EmailDeliveryError(
                "Password reset email could not be delivered at this time."
            )
        logger.info("Password reset email dispatched via Resend HTTPS API.")
        return True
    except EmailDeliveryError:
        raise
    except Exception as exc:
        logger.error(
            "Failed to dispatch password reset email via Resend (%s).",
            type(exc).__name__,
        )
        raise EmailDeliveryError(
            "Password reset email could not be delivered at this time."
        ) from exc


def send_password_reset_email(*, to_email: str, reset_token: str) -> bool:
    """
    Send a branded NEXORA password reset email (HTML + plain text).

    Uses Resend HTTPS API when RESEND_API_KEY is configured (recommended for
    Render Free Tier, which blocks outbound SMTP ports), otherwise falls back
    to SMTP. Returns False when neither is configured (dev mode).
    Never logs raw reset tokens, reset URLs, API keys, or SMTP credentials.
    """
    reset_url = (
        f"{settings.FRONTEND_BASE_URL.rstrip('/')}/reset-password?token={reset_token}"
    )
    expire_minutes = settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES
    subject = "Reset Your NEXORA Password"
    text_body = (
        "You requested a password reset for your NEXORA account.\n\n"
        f"Reset your password using this single-use link (expires in {expire_minutes} minutes):\n"
        f"{reset_url}\n\n"
        "If you did not request this, you can safely ignore this email. "
        "Your password will remain unchanged."
    )
    html_body = _build_reset_html(reset_url, expire_minutes)

    if settings.RESEND_API_KEY:
        return _send_via_resend(
            to_email=to_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
        )

    if not settings.SMTP_HOST:
        logger.warning(
            "Password reset email not sent: neither RESEND_API_KEY nor SMTP_HOST is configured (dev mode)."
        )
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((settings.EMAIL_FROM_NAME, settings.EMAIL_FROM))
    msg["To"] = to_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    ssl_context = ssl.create_default_context()
    try:
        if settings.SMTP_USE_SSL or settings.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(
                settings.SMTP_HOST,
                settings.SMTP_PORT,
                timeout=15,
                context=ssl_context,
            ) as server:
                if settings.SMTP_USER and settings.SMTP_PASSWORD:
                    server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
        else:
            with smtplib.SMTP(
                settings.SMTP_HOST, settings.SMTP_PORT, timeout=15
            ) as server:
                if settings.SMTP_USE_TLS:
                    server.starttls(context=ssl_context)
                if settings.SMTP_USER and settings.SMTP_PASSWORD:
                    server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
        logger.info("Password reset email dispatched via SMTP.")
        return True
    except Exception as exc:
        logger.error(
            "Failed to dispatch password reset email via SMTP (%s).",
            type(exc).__name__,
        )
        raise EmailDeliveryError(
            "Password reset email could not be delivered at this time."
        ) from exc
