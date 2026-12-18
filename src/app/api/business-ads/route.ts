import { NextRequest, NextResponse } from 'next/server';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';
import { defaultRevenueSettings, validRevenueSettings, type AdvertisingPlan, type RevenueSettings } from '@/lib/revenue';
import { databaseError } from '@/lib/db';
import { createClient } from '@/lib/supabase/server';

async function loadSettings(supabase: Awaited<ReturnType<typeof createClient>>): Promise<RevenueSettings> {
  const { data, error } = await supabase.from('admin_revenue_settings').select('settings').eq('id', true).maybeSingle();
  if (error) throw error;
  return validRevenueSettings(data?.settings) ? data.settings : defaultRevenueSettings;
}

export async function GET(request: NextRequest) {
  const auth = await requireAccount(['student', 'business_owner', 'resident', 'admin']);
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
    const { data: subscription, error: subscriptionError } = await auth.context.supabase.from('demo_ad_subscriptions').select('business_id,plan,billing_period,currency,amount,status,started_at,expires_at,display_order').eq('business_id', businessId).maybeSingle();
    if (subscriptionError) throw subscriptionError;
    const { data: payments, error: paymentsError } = await auth.context.supabase.from('demo_ad_payments')
      .select('id,reference_code,plan,billing_period,currency,amount,status,paid_at').eq('business_id', businessId).order('paid_at', { ascending: false }).limit(20);
    if (paymentsError) throw paymentsError;
    const settings = await loadSettings(auth.context.supabase);
    const currency = monetization.country === 'United States' ? 'USD' : 'PHP';
    const activeSubscription = subscription && subscription.status === 'demo_active' && new Date(subscription.expires_at) > new Date() ? subscription : null;
    return NextResponse.json({ success: true, data: { businessId, currency, prices: { monthly: settings.monthlyAdPrice[currency], yearly: settings.yearlyAdPrice[currency] }, subscription: activeSubscription, payments: payments || [] } }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ success: false, error: databaseError(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAccount(['student', 'business_owner', 'resident', 'admin']);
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
    const currency = monetization.country === 'United States' ? 'USD' : 'PHP';
    const period = billingPeriod as 'monthly' | 'yearly';
    const { data: checkout, error: checkoutError } = await auth.context.supabase.rpc('complete_demo_ad_checkout', {
      p_business_id: businessId,
      p_plan: plan,
      p_billing_period: period,
      p_currency: currency,
    });
    if (checkoutError) throw checkoutError;
    const completed = checkout as { subscription: { expires_at: string }; payment: Record<string, unknown> };
    return NextResponse.json({ success: true, data: { ...completed, adPlacement: plan, adPlacementExpiresAt: completed.subscription.expires_at, demoOnly: true } }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: databaseError(error) }, { status: 500 });
  }
}
