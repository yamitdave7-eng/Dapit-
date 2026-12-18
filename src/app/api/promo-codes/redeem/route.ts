import { NextRequest,NextResponse } from 'next/server';
import { isAuthFailure,requireAccount } from '@/lib/api-auth';
export async function POST(request:NextRequest){
  const auth=await requireAccount(['student','resident']); if(isAuthFailure(auth)) return auth.response;
  const body=await request.json().catch(()=>({})); const code=typeof body.code==='string'?body.code.trim():'';
  if(!code) return NextResponse.json({success:false,error:'Choose a promo code.'},{status:400});
  const {data,error}=await auth.context.supabase.rpc('redeem_business_promo',{p_code:code});
  if(error) return NextResponse.json({success:false,error:error.message},{status:400});
  return NextResponse.json({success:true,data});
}
