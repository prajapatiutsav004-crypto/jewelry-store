const WHATSAPP_SALON_NUMBER = (
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '918866896964'
).replace(/\D/g, '');

export function buildWhatsAppUrl(message) {
  return `https://wa.me/${WHATSAPP_SALON_NUMBER}?text=${encodeURIComponent(String(message || '').trim())}`;
}

export function buildProductWhatsAppUrl(product) {
  if (!product) return buildWhatsAppUrl('Namaste SUVARNA Atelier, I would like assistance.');
  return buildWhatsAppUrl(
    `Namaste SUVARNA Atelier, I would like to inquire about "${product.name}" (SKU: ${product.sku}, ${product.purity}, ${product.weightGrams}g).`
  );
}

export function buildOrderWhatsAppUrl(order) {
  if (!order) return buildWhatsAppUrl('Namaste SUVARNA Atelier, I need help with my order.');
  return buildWhatsAppUrl(
    `Namaste SUVARNA Atelier, regarding my order ${order.id} (Total: ₹${order.totals?.total || 0}, Status: ${order.status}).`
  );
}

export function buildConsultationWhatsAppUrl(consultation) {
  if (!consultation) return buildWhatsAppUrl('Namaste SUVARNA Atelier, regarding a bridal consultation.');
  return buildWhatsAppUrl(
    `Namaste SUVARNA Atelier, following up on my private salon request ${consultation.id} (${consultation.atelier}, ${consultation.occasion}).`
  );
}

export function formatAlertSummary(eventType, payload = {}) {
  if (eventType === 'order.created' || eventType === 'order.paid' || eventType === 'order.paid.webhook') {
    const label = eventType === 'order.created' ? 'New Reservation Order' : 'Paid Razorpay Order';
    return {
      title: `SUVARNA: ${label} ${payload.orderId || ''}`.trim(),
      body: [
        payload.customerName ? `Patron: ${payload.customerName}` : null,
        payload.total !== undefined ? `Total: ₹${Number(payload.total).toLocaleString('en-IN')}` : null,
        `Event: ${eventType}`,
      ]
        .filter(Boolean)
        .join(' · '),
      tags: 'gem,shopping_bags',
      priority: 'high',
    };
  }

  if (eventType === 'consultation.created') {
    return {
      title: `SUVARNA: Bridal Salon Request ${payload.consultationId || ''}`.trim(),
      body: [
        payload.atelier ? `Salon: ${payload.atelier}` : null,
        payload.occasion ? `Occasion: ${payload.occasion}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      tags: 'ring,calendar',
      priority: 'default',
    };
  }

  return {
    title: 'SUVARNA Atelier Alert',
    body: payload.message || `Test notification verified (${eventType}).`,
    tags: 'sparkles,white_check_mark',
    priority: 'default',
  };
}

function isNtfyUrl(urlString) {
  try {
    const parsed = new URL(urlString);
    return parsed.hostname === 'ntfy.sh' || parsed.hostname.endsWith('.ntfy.sh');
  } catch {
    return false;
  }
}

export async function dispatchConciergeNotification(eventType, payload, fetchImpl = fetch) {
  const ntfyTopic = process.env.NTFY_TOPIC?.trim();
  const webhookUrl =
    process.env.CONCIERGE_WEBHOOK_URL?.trim() ||
    (ntfyTopic ? `https://ntfy.sh/${encodeURIComponent(ntfyTopic)}` : '');
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const telegramChatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!webhookUrl && !(telegramToken && telegramChatId)) {
    return { sent: false, reason: 'not_configured' };
  }

  const summary = formatAlertSummary(eventType, payload);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    if (telegramToken && telegramChatId) {
      const res = await fetchImpl(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: telegramChatId,
          text: `${summary.title}\n${summary.body}`,
        }),
        signal: controller.signal,
      });
      return { sent: res.ok, provider: 'telegram', status: res.status };
    }

    if (isNtfyUrl(webhookUrl)) {
      const res = await fetchImpl(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          Title: summary.title,
          Priority: summary.priority,
          Tags: summary.tags,
        },
        body: summary.body,
        signal: controller.signal,
      });
      return { sent: res.ok, provider: 'ntfy', status: res.status };
    }

    const res = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'suvarna-atelier',
        eventType,
        title: summary.title,
        message: summary.body,
        timestamp: new Date().toISOString(),
        payload,
      }),
      signal: controller.signal,
    });
    return { sent: res.ok, provider: 'webhook', status: res.status };
  } catch {
    return { sent: false, reason: 'dispatch_failed' };
  } finally {
    clearTimeout(timer);
  }
}
