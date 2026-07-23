// Minimal PayPal Orders v2 helper (one-time product purchases). Fulfillment is
// shared with Stripe: capture -> grant entitlements (see /api/paypal/capture).
const BASE = process.env.PAYPAL_API_BASE!;

async function token(): Promise<string> {
  const auth = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString('base64');
  const r = await fetch(`${BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!r.ok) throw new Error('paypal token failed');
  return (await r.json()).access_token;
}

export async function createOrder(amountCents: number, custom: string) {
  const r = await fetch(`${BASE}/v2/checkout/orders`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [{ amount: { currency_code: 'USD', value: (amountCents / 100).toFixed(2) }, custom_id: custom }],
    }),
  });
  if (!r.ok) throw new Error('paypal create failed');
  return r.json();
}

export async function captureOrder(orderId: string) {
  const r = await fetch(`${BASE}/v2/checkout/orders/${orderId}/capture`, {
    method: 'POST', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
  });
  if (!r.ok) throw new Error('paypal capture failed');
  return r.json();
}
