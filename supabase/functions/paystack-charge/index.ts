import { handleCors, corsHeaders } from '../_shared/cors.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const URL=Deno.env.get('SUPABASE_URL')||'', SERVICE=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'', ANON=Deno.env.get('SUPABASE_ANON_KEY')||'', SECRET=Deno.env.get('PAYSTACK_SECRET_KEY')||'';
const json=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
const normalizePhone=(value:unknown)=>{const d=String(value||'').replace(/\D/g,'');if(/^0[17]\d{8}$/.test(d))return '254'+d.slice(1);if(/^[17]\d{8}$/.test(d))return '254'+d;if(/^254[17]\d{8}$/.test(d))return d;throw new Error('Enter a valid Kenyan Safaricom number.');};
Deno.serve(async(req:Request)=>{
 const cors=handleCors(req);if(cors)return cors;if(req.method!=='POST')return json(405,{error:'Method not allowed.'});
 if(!URL||!SERVICE||!ANON||!SECRET)return json(503,{error:'Paystack is not configured. Add PAYSTACK_SECRET_KEY to Supabase Edge Function secrets.'});
 const auth=req.headers.get('Authorization');if(!auth?.startsWith('Bearer '))return json(401,{error:'Sign in required.'});
 const userClient=createClient(URL,ANON,{global:{headers:{Authorization:auth}},auth:{persistSession:false}}),admin=createClient(URL,SERVICE,{auth:{persistSession:false}});
 const {data:userData,error:userError}=await userClient.auth.getUser();if(userError||!userData.user)return json(401,{error:'Invalid session.'});
 let body:any;try{body=await req.json();}catch{return json(400,{error:'Invalid JSON.'});}
 const paymentId=String(body.payment_id||'');
 if(body.action==='status'){
  if(!/^[0-9a-f-]{36}$/i.test(paymentId))return json(400,{error:'Valid payment ID is required.'});
  const {data:intent,error}=await admin.from('paystack_payment_intents').select('id,church_id,amount,purpose,phone_number,payer_name,reference,status,provider_message,created_at,updated_at').eq('id',paymentId).maybeSingle();
  if(error||!intent)return json(404,{error:'Payment request not found.'});
  const owner=userData.user.app_metadata?.role==='SUPER_ADMIN';
  if(!owner){const {data:m}=await admin.from('church_memberships').select('role').eq('church_id',intent.church_id).eq('user_id',userData.user.id).eq('status','active').maybeSingle();if(!['ADMIN','TREASURER'].includes(String(m?.role||'')))return json(403,{error:'You cannot view this payment.'});}
  return json(200,{payment_id:intent.id,status:intent.status,amount:intent.amount,purpose:intent.purpose,phone_number:intent.phone_number,payer_name:intent.payer_name,reference:intent.reference,message:intent.provider_message,created_at:intent.created_at,updated_at:intent.updated_at});
 }
 const churchId=String(body.church_id||''),amount=Number(body.amount),purpose=String(body.purpose||''),payerName=String(body.payer_name||'').trim().slice(0,120),email=String(body.email||userData.user.email||'').trim().toLowerCase();
 let phone:string;try{phone=normalizePhone(body.phone_number);}catch(e){return json(400,{error:e instanceof Error?e.message:'Invalid phone number.'});}
 if(!/^[0-9a-f-]{36}$/i.test(churchId)||!Number.isSafeInteger(amount)||amount<1||amount>150000||!['Tithe','Offering','Project','Harambee','Benevolence'].includes(purpose)||!/^\S+@\S+\.\S+$/.test(email))return json(400,{error:'Enter a valid church, email, amount and contribution type. M-Pesa limit is KES 150,000.'});
 const owner=userData.user.app_metadata?.role==='SUPER_ADMIN';
 if(!owner){const {data:m,error}=await admin.from('church_memberships').select('role').eq('church_id',churchId).eq('user_id',userData.user.id).eq('status','active').maybeSingle();if(error||!['ADMIN','TREASURER'].includes(String(m?.role||'')))return json(403,{error:'You need church finance permission to request a payment.'});}
 const key=String(req.headers.get('Idempotency-Key')||body.idempotency_key||'').trim();if(key.length<8||key.length>128)return json(400,{error:'A valid Idempotency-Key is required.'});
 const {data:existing,error:existingError}=await admin.from('paystack_payment_intents').select('id,status,amount,phone_number,purpose,payer_name,reference,provider_message').eq('church_id',churchId).eq('idempotency_key',key).maybeSingle();
 if(existingError)return json(500,{error:'Could not check the payment request key.'});
 if(existing){if(Number(existing.amount)!==amount||existing.phone_number!==phone||existing.purpose!==purpose||existing.payer_name!==payerName)return json(409,{error:'This idempotency key was already used for different payment details.'});return json(200,{payment_id:existing.id,status:existing.status,reference:existing.reference,customer_message:existing.provider_message||'Existing payment request.'});}
 const reference='imani_'+crypto.randomUUID().replaceAll('-','');
 const {data:intent,error:insertError}=await admin.from('paystack_payment_intents').insert({church_id:churchId,created_by:userData.user.id,payer_name:payerName,email,phone_number:phone,amount,purpose,reference,idempotency_key:key,status:'initiating'}).select('id').single();
 if(insertError||!intent)return json(500,{error:'Could not create the payment request.'});
 try{
  const response=await fetch('https://api.paystack.co/charge',{method:'POST',headers:{Authorization:'Bearer '+SECRET,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({email,amount:amount*100,currency:'KES',reference,mobile_money:{phone,provider:'mpesa'},metadata:{application:'Imani CMS',payment_id:intent.id,church_id:churchId,purpose}}),signal:AbortSignal.timeout(20000)});
  const result=await response.json().catch(()=>null);
  if(!response.ok||!result?.status||!result?.data?.reference){await admin.from('paystack_payment_intents').update({status:'failed',provider_message:'Paystack did not accept the charge request.',provider_payload:result}).eq('id',intent.id);return json(502,{error:'Paystack did not accept the M-Pesa request.'});}
  const state=String(result.data.status||'pending');
  await admin.from('paystack_payment_intents').update({status:state==='success'?'verification_required':'pending',provider_status:state,provider_message:String(result.data.display_text||'Check your phone and approve the M-Pesa prompt.'),provider_payload:result.data}).eq('id',intent.id);
  return json(200,{payment_id:intent.id,status:state==='success'?'verification_required':'pending',reference,customer_message:String(result.data.display_text||'Check your phone and approve the M-Pesa prompt.')});
 }catch{
  await admin.from('paystack_payment_intents').update({status:'verification_required',provider_message:'The charge request outcome is uncertain. Check status before retrying.'}).eq('id',intent.id);
  return json(502,{error:'The payment request outcome is uncertain. Check its status before retrying.'});
 }
});
