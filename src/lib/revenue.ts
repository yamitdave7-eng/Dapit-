export type MoneyCurrency = 'PHP' | 'USD';
export type BusinessScale = 'small' | 'medium' | 'large';
export type AdvertisingPlan = 'none' | 'featured' | 'spotlight';

export type RevenueSettings = {
  commissionPercent: number;
  monthlyCompletedBookings: Record<BusinessScale, number>;
  averageTransactionAmount: Record<MoneyCurrency, Record<BusinessScale, number>>;
  monthlyAdPrice: Record<MoneyCurrency, Record<Exclude<AdvertisingPlan, 'none'>, number>>;
  yearlyAdPrice: Record<MoneyCurrency, Record<Exclude<AdvertisingPlan, 'none'>, number>>;
};

export const defaultRevenueSettings: RevenueSettings = {
  commissionPercent: 10,
  // Example assumptions for a demo. Admins should replace these with actual figures.
  monthlyCompletedBookings: { small: 3, medium: 15, large: 60 },
  averageTransactionAmount: {
    PHP: { small: 500, medium: 1500, large: 5000 },
    USD: { small: 15, medium: 50, large: 150 },
  },
  monthlyAdPrice: {
    PHP: { featured: 500, spotlight: 1500 },
    USD: { featured: 10, spotlight: 30 },
  },
  yearlyAdPrice: {
    PHP: { featured: 5000, spotlight: 15000 },
    USD: { featured: 100, spotlight: 300 },
  },
};

export function validRevenueSettings(value: unknown): value is RevenueSettings {
  if (!value || typeof value !== 'object') return false;
  const settings = value as RevenueSettings;
  const validAmount = (amount: unknown) => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 && amount <= 1_000_000_000;
  return typeof settings.commissionPercent === 'number' && Number.isFinite(settings.commissionPercent)
    && settings.commissionPercent >= 0 && settings.commissionPercent <= 100
    && (['PHP', 'USD'] as const).every((currency) =>
      (['small', 'medium', 'large'] as const).every((tier) => validAmount(settings.averageTransactionAmount?.[currency]?.[tier]))
      && (['featured', 'spotlight'] as const).every((plan) => validAmount(settings.monthlyAdPrice?.[currency]?.[plan]))
      && (['featured', 'spotlight'] as const).every((plan) => validAmount(settings.yearlyAdPrice?.[currency]?.[plan]))
    ) && (['small', 'medium', 'large'] as const).every((tier) => validAmount(settings.monthlyCompletedBookings?.[tier]));
}
