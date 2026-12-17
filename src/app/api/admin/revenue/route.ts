import { NextRequest, NextResponse } from 'next/server';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';
import { defaultRevenueSettings, validRevenueSettings, type RevenueSettings } from '@/lib/revenue';
import { createClient } from '@/lib/supabase/server';

type BusinessEstimateRow = { country: string; operating_tier: string };
type AdSubscriptionRow = { currency: 'PHP' | 'USD'; amount: number; billing_period: 'monthly' | 'yearly'; expires_at: string };

async function getRevenueData(supabase: Awaited<ReturnType<typeof createClient>>, settings: RevenueSettings) {
  const { data, error } = await supabase.from('business_monetization').select('country,operating_tier');
  if (error) throw error;
  const estimates = { PHP: { commission: 0, advertising: 0, listings: 0 }, USD: { commission: 0, advertising: 0, listings: 0 } };
  for (const row of (data || []) as BusinessEstimateRow[]) {
    const country = row.country === 'United States' ? 'United States' : 'Philippines';
    const currency = country === 'United States' ? 'USD' : 'PHP';
    const scale = row.operating_tier === 'large' || row.operating_tier === 'medium' ? row.operating_tier : 'small';
    const estimatedOperatingAmount = settings.monthlyCompletedBookings[scale] * settings.averageTransactionAmount[currency][scale];
    estimates[currency].listings += 1;
    estimates[currency].commission += estimatedOperatingAmount * settings.commissionPercent / 100;
  }
  const { data: subscriptions, error: subscriptionError } = await supabase.from('demo_ad_subscriptions')
    .select('currency,amount,billing_period,expires_at').eq('status', 'demo_active').gt('expires_at', new Date().toISOString());
  if (subscriptionError) throw subscriptionError;
  for (const subscription of (subscriptions || []) as AdSubscriptionRow[]) {
    estimates[subscription.currency].advertising += subscription.billing_period === 'yearly' ? subscription.amount / 12 : subscription.amount;
  }
  return { settings, estimates, demoOnly: true as const };
}

export async function GET() {
  const auth = await requireAccount(['admin']);
  if (isAuthFailure(auth)) return auth.response;
  try {
    const { data, error } = await auth.context.supabase.from('admin_revenue_settings').select('settings').eq('id', true).maybeSingle();
    if (error) throw error;
    const settings = validRevenueSettings(data?.settings) ? data.settings : defaultRevenueSettings;
    return NextResponse.json({ success: true, data: await getRevenueData(auth.context.supabase, settings) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not load demo revenue estimates.' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAccount(['admin']);
  if (isAuthFailure(auth)) return auth.response;
  const body = await request.json().catch(() => ({}));
  if (!validRevenueSettings(body.settings)) return NextResponse.json({ success: false, error: 'Check commission, business scale, and ad prices.' }, { status: 400 });
  try {
    const settings = body.settings;
    const { error } = await auth.context.supabase.from('admin_revenue_settings').upsert({ id: true, settings, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    if (error) throw error;
    return NextResponse.json({ success: true, data: await getRevenueData(auth.context.supabase, settings) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not save revenue settings.' }, { status: 500 });
  }
}
