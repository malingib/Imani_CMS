import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const URL=Deno.env.get('SUPABASE_URL')||'',SERVICE=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',SECRET=Deno.env.get('PAYSTACK_SECRET_KEY')||'',WEBHOOK_SECRET=Deno.env.get('PAYSTACK_WEBHOOK_SECRET')||'';
const json=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const hex=(bytes:Uint8Array)=>[...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');
const equal=(a:string,b:string)=>{if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;};
async function hmac(key:string,message:Uint8Array){const cryptoKey=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-512'},false,['sign']);return hex(new Uint8Array(await crypto.subtle.sign('HMAC',cryptoKey,message)));}
async function postPayment(admin:any,intent:any,data:any){
 const amount=Number(data.amount)/100,reference=String(data.reference||''),currency=String(data.currency||'');
 if(currency!=='KES'||amount!==Number(intent.amount)||reference!==intent.reference)throw new Error('Payment details do not match the stored intent.');
 const receipt=reference;
 const {error}=await admin.from('transactions').insert({church_id:intent.church_id,member_id:null,member_name:intent.payer_name||null,amount:intent.amount,type:intent.purpose,payment_method:'Paystack M-Pesa',date:new Date().toISOString().slice(0,10),reference:receipt,category:'Income',notes:'Confirmed by Paystack charge.success webhook',phone_number:intent.phone_number,source:'INTEGRATED'});
 if(error&&error.code!=='23505')throw error;
 if(error?.code==='23505'){
  const {data:existing,error:lookupError}=await admin.from('transactions').select('id,church_id,amount,type,reference').eq('reference',receipt).eq('payment_method','Paystack M-Pesa').eq('source','INTEGRATED').maybeSingle();
  if(lookupError||!existing||existing.church_id!==intent.church_id||Number(existing.amount)!==Number(intent.amount)||existing.type!==intent.purpose)throw new Error('Payment reference conflicts with an existing ledger record.');
 }
 await admin.from('paystack_payment_intents').update({status:'succeeded',provider_status:'success',provider_message:'Payment confirmed and posted to the church ledger.',provider_payload:data,paid_at:new Date().toISOString()}).eq('id',intent.id).in('status',['pending','initiating','verification_required']);
}
Deno.serve(async(req:Request)=>{
 if(req.method!=='POST')return json(405,{error:'Method not allowed.'});
 if(!URL||!SERVICE||!SECRET||!WEBHOOK_SECRET)return json(503,{error:'Paystack webhook is not configured.'});
 const raw=new Uint8Array(await req.arrayBuffer()),header=req.headers.get('Paystack-Signature')||'';
 const parts=header.split(','),timestamp=parts.find(x=>x.startsWith('t='))?.slice(2)||'',signatures=parts.filter(x=>x.startsWith('v1=')).map(x=>x.slice(3));
 const ts=Number(timestamp),now=Math.floor(Date.now()/1000);
 if(!Number.isInteger(ts)||Math.abs(now-ts)>300||!signatures.length)return json(401,{error:'Invalid webhook signature.'});
 const expected=await hmac(WEBHOOK_SECRET,new Uint8Array([...new TextEncoder().encode(timestamp+'.'),...raw]));
 if(!signatures.some(sig=>/^[0-9a-f]{128}$/.test(sig)&&equal(sig,expected)))return json(401,{error:'Invalid webhook signature.'});
 let event:any;try{event=JSON.parse(new TextDecoder().decode(raw));}catch{return json(400,{error:'Invalid webhook body.'});}
 if(event.event!=='charge.success')return json(200,{received:true});
 const data=event.data||{},reference=String(data.reference||'');if(!reference)return json(400,{error:'Missing payment reference.'});
 const admin=createClient(URL,SERVICE,{auth:{persistSession:false}});
 const verify=await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(reference),{headers:{Authorization:'Bearer '+SECRET,Accept:'application/json'},signal:AbortSignal.timeout(15000)});
 const verified=await verify.json().catch(()=>null);
 if(!verify.ok||!verified?.status||verified.data?.status!=='success')return json(409,{error:'Transaction verification is not successful yet.'});
 const {data:intent,error}=await admin.from('paystack_payment_intents').select('*').eq('reference',reference).maybeSingle();
 if(error||!intent)return json(404,{error:'Payment intent not found.'});
 try{await postPayment(admin,intent,verified.data);return json(200,{received:true,processed:true});}catch{return json(409,{error:'Verified payment could not be reconciled. Retry webhook delivery.'});}
});
