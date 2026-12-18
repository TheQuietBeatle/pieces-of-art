"""New-order alerts to the shop owner. Each channel turns on when its keys are in Backend/.env:

  Email (Gmail):      SMTP_USER, SMTP_PASSWORD (Google app password)  + "notify_email" in admin settings
  Email (Resend):     RESEND_API_KEY, NOTIFY_EMAIL_FROM (needs a domain verified in Resend)
  WhatsApp (CallMeBot, free, for the owner's own phone):
                      CALLMEBOT_API_KEY                               + "notify_whatsapp" in admin settings
Failures are logged and never block the order.
"""
import asyncio
import logging
import smtplib
from email.message import EmailMessage
from email.utils import formataddr
from urllib.parse import quote

import httpx

from app.core.config import settings
from app.models import Order

log = logging.getLogger("notify")


def order_text(o: Order) -> str:
    lines = [f"New order #{o.number}: {o.currency} {o.total:g}"]
    for it in o.items:
        if it.state == "unavailable":
            lines.append(f"- NOT AVAILABLE: {it.qty} x {it.name}" + (f" ({it.variant})" if it.variant else ""))
            continue
        extra = f" ({it.variant})" if it.variant else ""
        custom = ", ".join(f"{k}: {v}" for k, v in it.customization.items())
        lines.append(f"- {it.qty} x {it.name}{extra} @ {it.price:g}" + (f" [{custom}]" if custom else ""))
    if o.discount:
        lines.append(f"Discount: -{o.discount:g} ({o.discount_label})")
    lines.append(f"Shipping: {o.shipping:g}" if o.shipping is not None else "Shipping: to confirm by location")
    c = o.customer
    lines += [f"Customer: {c.name}, {c.phone}" + (f", {c.email}" if c.email else ""),
              f"Address: {c.address}" + (f", {c.city}" if c.city else "") + (f", {c.country}" if c.country else ""),
              f"Payment: {o.payment}"]
    if c.notes:
        lines.append(f"Notes: {c.notes}")
    return "\n".join(lines)


def _smtp_send(to: str, subject: str, text: str, html: str = None):
    msg = EmailMessage()
    msg["From"] = formataddr((settings.SMTP_FROM_NAME, settings.SMTP_USER))
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")
    password = settings.SMTP_PASSWORD.replace(" ", "")
    # A fixed EHLO name: the serverless host's own name can be one Gmail hangs up on.
    host = "pieces-of-art.vercel.app"
    errors = []
    try:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, 465, local_hostname=host, timeout=8) as s:
            s.login(settings.SMTP_USER, password)
            s.send_message(msg)
            return
    except smtplib.SMTPAuthenticationError:
        raise
    except Exception as e:
        errors.append(f"465: {type(e).__name__}: {e}")
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, local_hostname=host, timeout=8) as s:
            s.starttls()
            s.ehlo(host)
            s.login(settings.SMTP_USER, password)
            s.send_message(msg)
            return
    except smtplib.SMTPAuthenticationError:
        raise
    except Exception as e:
        errors.append(f"{settings.SMTP_PORT}: {type(e).__name__}: {e}")
    raise RuntimeError(" | ".join(errors))


async def send_email(to: str, subject: str, text: str, html: str = None) -> str:
    if settings.SMTP_USER and settings.SMTP_PASSWORD:
        try:
            await asyncio.to_thread(_smtp_send, to, subject, text, html)
            return "email sent"
        except smtplib.SMTPAuthenticationError:
            return "email failed: Gmail refused the login. SMTP_PASSWORD must be a Google app password."
        except Exception as e:
            return f"email failed: {e}"
    if not settings.RESEND_API_KEY:
        return "email off (set SMTP_USER and SMTP_PASSWORD)"
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
            json={"from": settings.NOTIFY_EMAIL_FROM, "to": [to], "subject": subject, "text": text,
                  **({"html": html} if html else {})},
        )
    return "email sent" if r.status_code < 300 else f"email failed: {r.status_code} {r.text[:200]}"


async def send_whatsapp(phone: str, text: str) -> str:
    if not settings.CALLMEBOT_API_KEY:
        return "whatsapp off (no CALLMEBOT_API_KEY)"
    url = (f"https://api.callmebot.com/whatsapp.php?phone={quote(phone)}"
           f"&text={quote(text)}&apikey={quote(settings.CALLMEBOT_API_KEY)}")
    async with httpx.AsyncClient(timeout=20) as client:
        r = await client.get(url)
    return "whatsapp sent" if r.status_code < 300 else f"whatsapp failed: {r.status_code} {r.text[:200]}"


async def notify_owner(subject: str, text: str) -> list:
    from app.services.pricing import get_settings

    s = await get_settings()
    results = []
    for target, fn in ((s.notify_email, lambda: send_email(s.notify_email, subject, text)),
                       (s.notify_whatsapp, lambda: send_whatsapp(s.notify_whatsapp, text))):
        if not target:
            continue
        try:
            results.append(await fn())
        except Exception as e:  # never break checkout because of an alert
            results.append(f"failed: {e}")
    for r in results:
        log.info("notify: %s", r)
    return results


async def notify_new_order(order: Order):
    await notify_owner(f"New order #{order.number}", order_text(order))


def whatsapp_link(phone: str, text: str = "") -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    if digits.startswith("0") and len(digits) == 11:  # Egyptian mobile 01xxxxxxxxx
        digits = "2" + digits
    return f"https://wa.me/{digits}" + (f"?text={quote(text)}" if text else "")
