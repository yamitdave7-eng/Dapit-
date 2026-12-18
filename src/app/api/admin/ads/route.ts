import { NextRequest, NextResponse } from 'next/server';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';

type AdSubscription = {
  business_id: string;
  owner_id: string;
  plan: 'featured' | 'spotlight';
  billing_period: 'monthly' | 'yearly';
  currency: 'PHP' | 'USD';
  amount: number;
  status: 'demo_active' | 'demo_cancelled';
  started_at: string;
  expires_at: string;
  updated_at: string;
  display_order: number;
};

export async function GET() {
  const auth = await requireAccount(['admin']);
  if (isAuthFailure(auth)) return auth.response;

  try {
    const [{ data: subscriptions, error: subscriptionError }, { data: payments, error: paymentError }] = await Promise.all([
      auth.context.supabase.from('demo_ad_subscriptions').select('*').order('display_order', { ascending: true }).order('updated_at', { ascending: false }),
      auth.context.supabase.from('demo_ad_payments').select('*').order('paid_at', { ascending: false }).limit(50),
    ]);
    if (subscriptionError) throw subscriptionError;
    if (paymentError) throw paymentError;

    const businessIds = [...new Set([...(subscriptions || []).map((row) => row.business_id), ...(payments || []).map((row) => row.business_id)])];
    const ownerIds = [...new Set((subscriptions || []).map((row) => row.owner_id))];
    const [{ data: businesses, error: businessError }, { data: profiles, error: profileError }] = await Promise.all([
      businessIds.length ? auth.context.supabase.from('marketplace_records').select('id,data').eq('kind', 'business').in('id', businessIds) : Promise.resolve({ data: [], error: null }),
      ownerIds.length ? auth.context.supabase.from('profiles').select('id,display_name').in('id', ownerIds) : Promise.resolve({ data: [], error: null }),
    ]);
    if (businessError) throw businessError;
    if (profileError) throw profileError;
    const businessMap = new Map((businesses || []).map((row) => [row.id, row.data as { name?: string; category?: string; image?: string }]));
    const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile.display_name]));
    const enrichedSubscriptions = ((subscriptions || []) as AdSubscription[]).map((subscription) => ({
      ...subscription,
      business: businessMap.get(subscription.business_id) || null,
      owner_name: profileMap.get(subscription.owner_id) || 'DAPIT member',
      effective_status: subscription.status !== 'demo_active' ? 'cancelled' : new Date(subscription.expires_at) <= new Date() ? 'expired' : 'active',
    }));
    const enrichedPayments = (payments || []).map((payment) => ({
      ...payment,
      business_name: businessMap.get(payment.business_id)?.name || 'Removed business',
    }));
    return NextResponse.json({ success: true, data: { subscriptions: enrichedSubscriptions, payments: enrichedPayments } }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not load advertising records.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAccount(['admin']);
  if (isAuthFailure(auth)) return auth.response;
  const body = await request.json().catch(() => ({}));
  const businessId = typeof body.businessId === 'string' ? body.businessId : '';
  const status = body.status;
  const displayOrder = Number(body.displayOrder);
  if (!businessId || !['demo_active', 'demo_cancelled'].includes(status)
    || !Number.isInteger(displayOrder) || displayOrder < 0 || displayOrder > 100000) {
    return NextResponse.json({ success: false, error: 'Choose a subscription status and display order.' }, { status: 400 });
  }
  const { error } = await auth.context.supabase.rpc('admin_manage_demo_ad_subscription', {
    p_business_id: businessId,
    p_status: status,
    p_display_order: displayOrder,
  });
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
