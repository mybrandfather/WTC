import Stripe from 'stripe';
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' });

export const PLAN_PRICE: Record<'story_explorer' | 'family', string | undefined> = {
  story_explorer: process.env.STRIPE_PRICE_EXPLORER,
  family: process.env.STRIPE_PRICE_FAMILY,
};
export const PLAN_INCLUDED: Record<'story_explorer' | 'family', number> = {
  story_explorer: 1, family: 3,
};

// Ensure the profile has a Stripe customer, creating one on first use.
export async function ensureCustomer(opts: { email: string; userId: string; existing?: string | null }) {
  if (opts.existing) return opts.existing;
  const customer = await stripe.customers.create({ email: opts.email, metadata: { user_id: opts.userId } });
  return customer.id;
}
