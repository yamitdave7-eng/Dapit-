import { NextRequest, NextResponse } from 'next/server';
import { isAuthFailure, requireAccount } from '@/lib/api-auth';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const businessId = request.nextUrl.searchParams.get('businessId');
  const auth = await requireAccount();
  if (isAuthFailure(auth) && auth.response.status !== 401) return auth.response;
  const supabase = isAuthFailure(auth) ? await createClient() : auth.context.supabase;
  let query = supabase.from('business_promo_codes').select('id,business_id,code,discount_percent,active,starts_at,expires_at,created_at').order('created_at',{ascending:false});
  if (businessId) query = query.eq('business_id',businessId);
  const {data,error}=await query;
  if(error) return NextResponse.json({success:false,error:error.message},{status:500});
  const rows=data||[];
  const businessIds=[...new Set(rows.map(row=>row.business_id).filter((id):id is string=>Boolean(id)))];
  const {data:businesses,error:businessError}=businessIds.length?await supabase.from('marketplace_records').select('id,data').in('id',businessIds):{data:[],error:null};
  if(businessError)return NextResponse.json({success:false,error:businessError.message},{status:500});
  const businessMap=new Map((businesses||[]).map(row=>[row.id,(row.data as {name?:string}).name||'Business']));
  const canSeeCounts=!isAuthFailure(auth)&&(auth.context.profile.role==='admin'||(auth.context.profile.role==='business_owner'&&businessId));
  const ids=rows.map((row)=>row.id);
  const {data:redemptions, error:redemptionError}=canSeeCounts&&ids.length ? await supabase.from('promo_code_redemptions').select('promo_code_id,redeemed_at').in('promo_code_id',ids).order('redeemed_at',{ascending:false}) : {data:[],error:null};
  if(redemptionError) return NextResponse.json({success:false,error:redemptionError.message},{status:500});
  const counts=new Map<string,number>(); for(const row of redemptions||[]) counts.set(row.promo_code_id,(counts.get(row.promo_code_id)||0)+1);
  return NextResponse.json({success:true,data:rows.map(row=>({...row,business_name:row.business_id?businessMap.get(row.business_id)||'Business':'DAPIT community offer',redemptions:counts.get(row.id)||0}))},{headers:{'Cache-Control':'no-store'}});
}

export async function POST(request: NextRequest) {
  const auth=await requireAccount(['business_owner','admin']); if(isAuthFailure(auth)) return auth.response;
  const body=await request.json().catch(()=>({}));
  const businessId=typeof body.businessId==='string'?body.businessId:'';
  const code=typeof body.code==='string'?body.code.trim():'';
  const discount=Number(body.discountPercent);
  if((!businessId&&auth.context.profile.role!=='admin')||!/^[A-Za-z0-9_-]{3,32}$/.test(code)||!Number.isFinite(discount)||discount<=0||discount>100) return NextResponse.json({success:false,error:'Enter a 3–32 character code and a discount from 0.1% to 100%.'},{status:400});
  const supabase=auth.context.supabase;
  if(businessId){const {data:listing,error:lookupError}=await supabase.from('marketplace_records').select('id,owner_id').eq('id',businessId).eq('kind','business').maybeSingle();if(lookupError)return NextResponse.json({success:false,error:lookupError.message},{status:500});if(!listing||(listing.owner_id!==auth.context.user.id&&auth.context.profile.role!=='admin'))return NextResponse.json({success:false,error:'You can only create promo codes for a business you manage.'},{status:403});}
  const expiry=typeof body.expiresAt==='string'&&body.expiresAt?new Date(body.expiresAt):null;
  if(expiry&&(!Number.isFinite(expiry.getTime())||expiry<=new Date())) return NextResponse.json({success:false,error:'Choose a future expiry date.'},{status:400});
  const {data,error}=await supabase.from('business_promo_codes').insert({business_id:businessId,code,discount_percent:discount,expires_at:expiry?.toISOString()||null,created_by:auth.context.user.id}).select('id,business_id,code,discount_percent,active,starts_at,expires_at,created_at').single();
  if(error) return NextResponse.json({success:false,error:error.code==='23505'?'That promo code is already in use.':error.message},{status:400});
  return NextResponse.json({success:true,data:{...data,redemptions:0}},{status:201});
}

export async function PATCH(request:NextRequest){
  const auth=await requireAccount(['business_owner','admin']);if(isAuthFailure(auth))return auth.response;const body=await request.json().catch(()=>({}));
  if(typeof body.id!=='string'||typeof body.active!=='boolean')return NextResponse.json({success:false,error:'Choose a promo code and status.'},{status:400});
  const {data,error}=await auth.context.supabase.from('business_promo_codes').update({active:body.active}).eq('id',body.id).select('id').maybeSingle();
  if(error)return NextResponse.json({success:false,error:error.message},{status:400});if(!data)return NextResponse.json({success:false,error:'You can only manage promo codes for a business you own.'},{status:403});return NextResponse.json({success:true});
}
