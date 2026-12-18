"""Emails to customers, sent when the order has an email address and an email channel is set up.

- Order received: right after checkout.
- Status updates: when the admin marks an order confirmed, shipped, delivered or cancelled.
Sent from the Gmail account in SMTP_USER when it is set (see notify.py). Otherwise from
NOTIFY_EMAIL_FROM through Resend. Resend only delivers to other people's inboxes from a domain
you verified in Resend (e.g. "Pieces of Art <orders@yourdomain.com>"); the test sender
onboarding@resend.dev can only email your own Resend account address.
Failures are logged and never block an order or a status change.
"""
import logging
from html import escape

from app.models import Order
from app.services.notify import send_email

log = logging.getLogger("customer_email")

TEAL, INK, STONE, SAND = "#22636F", "#1C1B1A", "#66625E", "#EFEAE3"

STATUS_COPY = {
    "confirmed": ("Your order is confirmed", "We've confirmed your order and we're preparing it now."),
    "confirmed_partly": ("Your order is confirmed", "We've confirmed your order and we're preparing it now. "
                         "Sorry, some pieces are not available right now, so they are not part of the order "
                         "and you won't be charged for them."),
    "preparing": ("We're preparing your order", "We're preparing your pieces now and will let you know when they leave us."),
    "picked_up": ("Your order is with the courier", "The courier has picked up your order."),
    "out_for_delivery": ("Your order is out for delivery", "Your order is out for delivery today. Please keep your phone close."),
    "shipped": ("Your order is on its way", "Your order has been shipped. We'll contact you on WhatsApp if the courier needs anything."),
    "delivered": ("Your order was delivered", "Your order has been delivered. We hope you love it! Tag us on Instagram, we'd love to see it."),
    "cancelled": ("Your order was cancelled", "Your order has been cancelled. If this is a surprise, please message us on WhatsApp."),
    "rejected": ("We couldn't accept your order", "We're sorry, we couldn't accept your order."),
}
PAYMENT = {"cod": "Cash on delivery", "instapay": "InstaPay"}


def money(o: Order, amount: float) -> str:
    return f"{o.currency} {amount:,.2f}".replace(".00", "")


def _items_html(o: Order) -> str:
    rows = []
    for it in o.items:
        name = escape(it.name) + (f" ({escape(it.variant)})" if it.variant else "")
        if it.state == "unavailable":
            rows.append(f"<tr><td style='padding:6px 0;color:{STONE}'><s>{it.qty} × {name}</s> "
                        f"<span style='font-size:12px'>(not available, not charged)</span></td>"
                        f"<td style='padding:6px 0;text-align:right;color:{STONE}'>-</td></tr>")
            continue
        custom = "".join(
            f"<br><span style='color:{STONE};font-size:12px'>{escape(k.replace('_', ' ').title())}: "
            + ("photo attached" if str(v).startswith(("http", "/api/")) else escape(str(v))) + "</span>"
            for k, v in it.customization.items())
        rows.append(f"<tr><td style='padding:6px 0'>{it.qty} × {name}{custom}</td>"
                    f"<td style='padding:6px 0;text-align:right;white-space:nowrap'>{money(o, it.price * it.qty)}</td></tr>")
    rows.append(f"<tr><td style='padding:6px 0;border-top:1px solid {SAND}'>Subtotal</td>"
                f"<td style='padding:6px 0;text-align:right;border-top:1px solid {SAND}'>{money(o, o.subtotal)}</td></tr>")
    if o.discount:
        rows.append(f"<tr><td style='padding:6px 0'>Discount ({escape(o.discount_label or '')})</td>"
                    f"<td style='padding:6px 0;text-align:right'>-{money(o, o.discount)}</td></tr>")
    ship = money(o, o.shipping) if o.shipping is not None else "Confirmed on WhatsApp"
    rows.append(f"<tr><td style='padding:6px 0'>Shipping</td><td style='padding:6px 0;text-align:right'>{ship}</td></tr>")
    rows.append(f"<tr><td style='padding:6px 0;font-weight:600'>Total</td>"
                f"<td style='padding:6px 0;text-align:right;font-weight:600'>{money(o, o.total)}</td></tr>")
    return "<table style='width:100%;border-collapse:collapse;font-size:14px'>" + "".join(rows) + "</table>"


def _layout(title: str, intro: str, o: Order, contact: str) -> str:
    c = o.customer
    address = ", ".join(escape(x) for x in [c.address, c.city or "", c.country or ""] if x)
    return f"""<div style="background:#FAF8F5;padding:24px;font-family:Arial,Helvetica,sans-serif;color:{INK}">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid {SAND};border-radius:12px;overflow:hidden">
<div style="background:#0B0B0C;color:#fff;padding:18px 24px;font-family:Georgia,serif;font-size:22px">Pieces of Art</div>
<div style="padding:24px">
<h1 style="font-family:Georgia,serif;font-weight:500;font-size:24px;margin:0 0 8px">{escape(title)}</h1>
<p style="margin:0 0 16px;color:{STONE}">Hi {escape(c.name)}, {escape(intro)}</p>
<p style="margin:0 0 16px;font-size:14px"><b>Order #{o.number}</b> · {PAYMENT.get(o.payment, escape(o.payment))}</p>
{_items_html(o)}
<p style="margin:16px 0 0;font-size:14px;color:{STONE}">Delivering to: {address}</p>
{contact}
</div></div>
<p style="text-align:center;color:{STONE};font-size:12px;margin-top:16px">No returns unless the piece arrives defective.</p>
</div>"""


async def _contact_html() -> str:
    from app.services.pricing import get_settings

    s = await get_settings()
    links = []
    if s.whatsapp_number:
        links.append(f"<a href='https://wa.me/{escape(s.whatsapp_number)}' style='color:{TEAL}'>WhatsApp</a>")
    if s.instagram:
        links.append(f"<a href='{escape(s.instagram)}' style='color:{TEAL}'>Instagram</a>")
    return f"<p style='margin:16px 0 0;font-size:14px'>Questions? Message us on {' or '.join(links)}.</p>" if links else ""


async def _instapay_note(o: Order) -> str:
    if o.payment != "instapay":
        return ""
    from app.services.pricing import get_settings

    s = await get_settings()
    who = f" to <b>{escape(s.instapay_handle)}</b>" if s.instapay_handle else ""
    return (f"<p style='margin:16px 0 0;font-size:14px;background:#E4F3F6;padding:12px;border-radius:8px'>"
            f"Please send {money(o, o.total)} by InstaPay{who} and share the screenshot with us on WhatsApp.</p>")


async def _send(o: Order, subject: str, title: str, intro: str, with_payment_note: bool = False) -> str:
    if not o.customer.email:
        return "no customer email"
    try:
        contact = (await _instapay_note(o) if with_payment_note else "") + await _contact_html()
        html = _layout(title, intro, o, contact)
        text = f"Hi {o.customer.name}, {intro}\n\nOrder #{o.number}, total {money(o, o.total)}.\n\nPieces of Art"
        result = await send_email(o.customer.email, subject, text, html=html)
    except Exception as e:  # never break checkout or the admin because of an email
        result = f"failed: {e}"
    log.info("customer email #%s: %s", o.number, result)
    return result


async def email_order_received(o: Order) -> str:
    return await _send(o, f"We got your order #{o.number} | Pieces of Art", "Thank you for your order",
                       "we've received your order and will contact you soon to confirm it.", with_payment_note=True)


async def email_status_change(o: Order) -> str:
    if o.status not in STATUS_COPY:
        return "no email for this status"
    key = "confirmed_partly" if o.status == "confirmed" and any(i.state == "unavailable" for i in o.items) else o.status
    title, intro = STATUS_COPY[key]
    if o.status in {"picked_up", "out_for_delivery", "shipped"} and o.tracking_number:
        intro += f" Tracking number: {o.tracking_number}."
    if o.status == "rejected":
        if o.reject_reason:
            intro += f" Reason: {o.reject_reason}."
        if o.reject_message:
            intro += f" {o.reject_message}"
    return await _send(o, f"{title} (#{o.number}) | Pieces of Art", title, intro[0].lower() + intro[1:])
