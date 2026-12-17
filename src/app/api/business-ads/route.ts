import { NextRequest, NextResponse } from 'next/server';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';
import { defaultRevenueSettings, validRevenueSettings, type AdvertisingPlan, type RevenueSettings } from '@/lib/revenue';
import { createClient } from '@/lib/supabase/server';

async function loadSettings(supabase: Awaited<ReturnType<typeof createClient>>): Promise<RevenueSettings> {
  const { data, error } = await supabase.from('admin_revenue_settings').select('settings').eq('id', true).maybeSingle();
  if (error) throw error;
  return validRevenueSettings(data?.settings) ? data.settings : defaultRevenueSettings;
}

export async function GET(request: NextRequest) {
  const auth = await requireAccount(['business_owner', 'resident', 'admin']);
  if (isAuthFailure(auth)) return auth.response;
  const businessId = request.nextUrl.searchParams.get('businessId') || '';
  try {
    const { data: listing, error: listingError } = await auth.context.supabase.from('marketplace_records').select('id,owner_id,data').eq('id', businessId).eq('kind', 'business').maybeSingle();
    if (listingError) throw listingError;
    if (!listing) return NextResponse.json({ success: false, error: 'Business listing not found.' }, { status: 404 });
    if (listing.owner_id !== auth.context.user.id && auth.context.profile.role !== 'admin') return NextResponse.json({ success: false, error: 'You can only manage ads for a business you own.' }, { status: 403 });
    const { data: monetization, error: monetizationError } = await auth.context.supabase.from('business_monetization').select('country').eq('business_id', businessId).maybeSingle();
    if (monetizationError) throw monetizationError;
    if (!monetization) return NextResponse.json({ success: false, error: 'This listing needs country details before ad pricing is available.' }, { status: 409 });
    const { data: subscription, error: subscriptionError } = await auth.context.supabase.from('demo_ad_subscriptions').select('plan,billing_period,currency,amount,status,started_at,expires_at').eq('business_id', businessId).maybeSingle();
    if (subscriptionError) throw subscriptionError;
    const settings = await loadSettings(auth.context.supabase);
    const currency = monetization.country === 'United States' ? 'USD' : 'PHP';
    const activeSubscription = subscription && subscription.status === 'demo_active' && new Date(subscription.expires_at) > new Date() ? subscription : null;
    return NextResponse.json({ success: true, data: { businessId, currency, prices: { monthly: settings.monthlyAdPrice[currency], yearly: settings.yearlyAdPrice[currency] }, subscription: activeSubscription } }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not load ad options.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAccount(['business_owner', 'resident', 'admin']);
  if (isAuthFailure(auth)) return auth.response;
  const body = await request.json().catch(() => ({}));
  const businessId = typeof body.businessId === 'string' ? body.businessId : '';
  const plan = body.plan as Exclude<AdvertisingPlan, 'none'>;
  const billingPeriod = body.billingPeriod;
  if (!businessId || !['featured', 'spotlight'].includes(plan) || !['monthly', 'yearly'].includes(String(billingPeriod))) {
    return NextResponse.json({ success: false, error: 'Choose an ad plan and billing period.' }, { status: 400 });
  }
  try {
    const { data: listing, error: listingError } = await auth.context.supabase.from('marketplace_records').select('id,owner_id,data').eq('id', businessId).eq('kind', 'business').maybeSingle();
    if (listingError) throw listingError;
    if (!listing) return NextResponse.json({ success: false, error: 'Business listing not found.' }, { status: 404 });
    if (listing.owner_id !== auth.context.user.id && auth.context.profile.role !== 'admin') return NextResponse.json({ success: false, error: 'You can only manage ads for a business you own.' }, { status: 403 });
    const { data: monetization, error: monetizationError } = await auth.context.supabase.from('business_monetization').select('country').eq('business_id', businessId).maybeSingle();
    if (monetizationError) throw monetizationError;
    if (!monetization) return NextResponse.json({ success: false, error: 'This listing needs country details before demo checkout.' }, { status: 409 });
    const settings = await loadSettings(auth.context.supabase);
    const currency = monetization.country === 'United States' ? 'USD' : 'PHP';
    const period = billingPeriod as 'monthly' | 'yearly';
    const amount = period === 'yearly' ? settings.yearlyAdPrice[currency][plan] : settings.monthlyAdPrice[currency][plan];
    const startedAt = new Date();
    const expiresAt = new Date(startedAt);
    if (period === 'yearly') expiresAt.setFullYear(expiresAt.getFullYear() + 1);
    else {
      const startingDay = expiresAt.getDate();
      expiresAt.setMonth(expiresAt.getMonth() + 1);
      if (expiresAt.getDate() < startingDay) expiresAt.setDate(0);
    }
    const { data: subscription, error: saveError } = await auth.context.supabase.from('demo_ad_subscriptions').upsert({
      business_id: businessId,
      owner_id: listing.owner_id,
      plan,
      billing_period: period,
      currency,
      amount,
      status: 'demo_active',
      started_at: startedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      updated_at: startedAt.toISOString(),
    }, { onConflict: 'business_id' }).select('plan,billing_period,currency,amount,status,started_at,expires_at').single();
    if (saveError) throw saveError;
    const listingQuery = auth.context.supabase.from('marketplace_records').update({ data: { ...listing.data, adPlacement: plan, adPlacementExpiresAt: expiresAt.toISOString() }, updated_at: startedAt.toISOString() }).eq('id', businessId).eq('kind', 'business');
    if (auth.context.profile.role !== 'admin') listingQuery.eq('owner_id', auth.context.user.id);
    const { error: listingUpdateError } = await listingQuery;
    if (listingUpdateError) throw listingUpdateError;
    return NextResponse.json({ success: true, data: { subscription, adPlacement: plan, adPlacementExpiresAt: expiresAt.toISOString(), demoOnly: true } }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'The demo checkout could not be completed.' }, { status: 500 });
  }
}
