export const money = (cents: number) => '$' + (cents / 100).toFixed(2);
export const PLANS = {
  story_explorer: { name: 'Story Explorer', base: 999, included: 1 },
  family:         { name: 'Family Plan',    base: 1799, included: 3 },
} as const;
export const EXTRA_CHILD_CENTS = 399;
export const subscriptionTotal = (plan: keyof typeof PLANS, children: number) =>
  PLANS[plan].base + Math.max(0, children - PLANS[plan].included) * EXTRA_CHILD_CENTS;
