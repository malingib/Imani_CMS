import React,{FormEvent,useEffect,useState} from 'react';
import {CheckCircle2,Clock3,Loader2,Smartphone,XCircle} from 'lucide-react';
import {getPaystackPaymentStatus,initiatePaystackPayment,type PaystackPaymentStatus,type PaystackPurpose} from '../src/lib/paystack-service';
import {useApp} from '../src/lib/AppProvider';
type Props={churchId:string};
const terminal=(p:PaystackPaymentStatus)=>p.status==='failed'||p.status==='verification_required'||p.status==='succeeded';
const MpesaPaymentDialog:React.FC<Props>=({churchId})=>{
 const {refreshData}=useApp();
 const [open,setOpen]=useState(false),[phone,setPhone]=useState(''),[payer,setPayer]=useState(''),[amount,setAmount]=useState('');
 const [purpose,setPurpose]=useState<PaystackPurpose>('Tithe'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [paymentId,setPaymentId]=useState(''),[status,setStatus]=useState<PaystackPaymentStatus|null>(null),[message,setMessage]=useState(''),[refreshed,setRefreshed]=useState(false),[idempotencyKey,setIdempotencyKey]=useState('');
 useEffect(()=>{if(!paymentId||!status||terminal(status))return;let alive=true,timer:number|undefined;
  const poll=async()=>{try{const next=await getPaystackPaymentStatus(paymentId);if(!alive)return;setStatus(next);setMessage(next.message||'');if(next.status==='succeeded'&&!refreshed){setRefreshed(true);await refreshData();}if(!terminal(next))timer=window.setTimeout(poll,5000);}catch(e){if(alive){setMessage(e instanceof Error?e.message:'Status check failed.');timer=window.setTimeout(poll,8000);}}};
  timer=window.setTimeout(poll,3000);return()=>{alive=false;if(timer)window.clearTimeout(timer);};
 },[paymentId,status?.status,refreshed,refreshData]);
 const reset=()=>{setOpen(false);setPaymentId('');setStatus(null);setMessage('');setError('');setPhone('');setPayer('');setAmount('');setRefreshed(false);setIdempotencyKey('');};
 const submit=async(e:FormEvent)=>{e.preventDefault();setError('');const value=Number(amount);
  if(!/^(\\+?254|0)?[17]\\d{8}$/.test(phone.replace(/[\\s()-]/g,''))){setError('Enter a valid Kenyan Safaricom mobile number.');return;}
  if(!Number.isSafeInteger(value)||value<1||value>150000){setError('Enter an amount between KES 1 and KES 150,000.');return;}
  if(!churchId){setError('Church workspace is not configured.');return;}setBusy(true);
  try{const key=idempotencyKey||crypto.randomUUID();setIdempotencyKey(key);const result=await initiatePaystackPayment({church_id:churchId,phone_number:phone,payer_name:payer.trim(),amount:value,purpose,idempotency_key:key});setPaymentId(result.payment_id);setMessage(result.customer_message);setStatus({payment_id:result.payment_id,status:result.status as PaystackPaymentStatus['status'],amount:value,purpose,phone_number:phone,payer_name:payer,reference:result.reference,message:result.customer_message,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});}
  catch(err){setError(err instanceof Error?err.message:'Paystack payment could not be initiated.');}finally{setBusy(false);}
 };
 return <><button type="button" onClick={()=>setOpen(true)} disabled={!churchId} className="inline-flex items-center justify-center gap-2 rounded-lg border border-teal-700 bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"><Smartphone size={16}/> Request M-Pesa</button>
 {open&&<div className="fixed inset-0 z-[800] flex items-center justify-center bg-slate-950/50 p-4"><section role="dialog" aria-modal="true" aria-labelledby="paystack-dialog-title" className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
 <header className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Finance Hub · Paystack</p><h3 id="paystack-dialog-title" className="mt-1 text-xl font-semibold text-slate-950">Request M-Pesa payment</h3><p className="mt-1 text-sm text-slate-500">The church ledger is updated only after Paystack verifies the successful payment.</p></div><button type="button" aria-label="Close" onClick={reset} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><XCircle size={19}/></button></header>
 {!paymentId?<form onSubmit={submit} className="mt-6 space-y-4">
 <label className="block space-y-1.5"><span className="text-sm font-medium text-slate-700">Payer name (optional)</span><input value={payer} onChange={e=>setPayer(e.target.value)} maxLength={120} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Name for the finance record"/></label>
 <label className="block space-y-1.5"><span className="text-sm font-medium text-slate-700">Safaricom M-Pesa phone number</span><input required value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel" className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="07xx xxx xxx"/></label>
 <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><label className="block space-y-1.5"><span className="text-sm font-medium text-slate-700">Amount (KES)</span><input required type="number" min="1" max="150000" step="1" value={amount} onChange={e=>setAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="1000"/></label><label className="block space-y-1.5"><span className="text-sm font-medium text-slate-700">Contribution</span><select value={purpose} onChange={e=>setPurpose(e.target.value as PaystackPurpose)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"><option>Tithe</option><option>Offering</option><option>Project</option><option>Harambee</option><option>Benevolence</option></select></label></div>
 {error&&<p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800">{error}</p>}
 <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={reset} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">Cancel</button><button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy&&<Loader2 size={16} className="animate-spin"/>}Send M-Pesa prompt</button></footer></form>
 :<div className="mt-6 space-y-4"><div className={'rounded-lg border p-4 '+(status?.status==='succeeded'?'border-emerald-200 bg-emerald-50':status?.status==='failed'?'border-rose-200 bg-rose-50':'border-slate-200 bg-slate-50')}>
 <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">{status?.status==='succeeded'?<CheckCircle2 className="text-emerald-700"/>:status?.status==='failed'?<XCircle className="text-rose-700"/>:<Clock3 className="text-amber-700"/>}{status?.status==='succeeded'?'Payment confirmed':status?.status==='failed'?'Payment failed':status?.status==='verification_required'?'Payment needs reconciliation':'Waiting for payer approval'}</div>
 <p className="mt-2 text-sm text-slate-600">{message||status?.message||'The payment request is being processed.'}</p><p className="mt-3 text-lg font-semibold text-slate-950">KES {Number(status?.amount||amount).toLocaleString('en-KE')}</p>{status?.reference&&<p className="mt-1 text-xs text-slate-600">Paystack reference: <strong>{status.reference}</strong></p>}</div>
 {status?.status==='pending'&&<p className="text-xs text-slate-500">Approve the prompt on the Safaricom phone. It may take up to 180 seconds. Do not start another request while this one is pending.</p>}
 {status?.status==='verification_required'&&<p className="text-xs text-amber-800">The payment response needs reconciliation. Do not retry or record the contribution manually until its status is checked.</p>}
 {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}<div className="flex justify-end"><button type="button" onClick={reset} className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white">Close</button></div></div>}
 </section></div>}</>;
};
export default MpesaPaymentDialog;
