import { supabase } from './supabase';
export type PaystackPurpose='Tithe'|'Offering'|'Project'|'Harambee'|'Benevolence';
export type PaystackPaymentInput={church_id:string;phone_number:string;payer_name:string;amount:number;purpose:PaystackPurpose;idempotency_key?:string};
export type PaystackPaymentStatus={payment_id:string;status:'initiating'|'pending'|'succeeded'|'failed'|'verification_required';amount:number;purpose:string;phone_number:string;payer_name:string;reference:string;message:string|null;created_at:string;updated_at:string};
export async function initiatePaystackPayment(input:PaystackPaymentInput){
 const key=input.idempotency_key||crypto.randomUUID();
 const {data,error}=await supabase.functions.invoke('paystack-charge',{body:{...input,idempotency_key:key},headers:{'Idempotency-Key':key}});
 if(error)throw new Error(error.message||'Paystack payment request failed.');
 if(!data||data.error)throw new Error(data?.error||'Paystack payment could not be initiated.');
 return data as {payment_id:string;status:string;reference:string;customer_message:string};
}
export async function getPaystackPaymentStatus(id:string){
 const {data,error}=await supabase.functions.invoke('paystack-charge',{body:{action:'status',payment_id:id}});
 if(error)throw new Error(error.message||'Payment status could not be loaded.');
 if(!data||data.error)throw new Error(data?.error||'Payment status could not be loaded.');
 return data as PaystackPaymentStatus;
}
