import { supabase } from './supabase';

export type RegistrationRequest = {
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  churchName?: string;
  role?: string;
  message?: string;
};

export type RegistrationStatus = 'pending' | 'approved' | 'rejected';

export interface RegistrationRecord {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  church_name?: string;
  requested_role?: string;
  status: RegistrationStatus;
  message?: string;
  admin_notes?: string;
  created_at: string;
  reviewed_at?: string;
  reviewed_by?: string;
}

export async function createRegistrationRequest(request: RegistrationRequest): Promise<void> {
  const { error } = await supabase
    .from('registration_requests')
    .insert({
      email: request.email.trim().toLowerCase(),
      first_name: request.firstName.trim(),
      last_name: request.lastName.trim(),
      phone: request.phone?.trim() || null,
      church_name: request.churchName?.trim() || null,
      requested_role: request.role?.trim() || null,
      message: request.message?.trim() || null,
      status: 'pending',
      reviewed_at: null,
      reviewed_by: null,
    });

  if (error) throw new Error(error.message);
}

export async function logUserAction(
  userId: string,
  userName: string,
  userEmail: string,
  action: string,
  module: string,
  entityType: string,
  entityId: string,
  details?: {
    oldValues?: Record<string, any>;
    newValues?: Record<string, any>;
    metadata?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
    severity?: 'info' | 'warning' | 'error' | 'critical';
  }
) {
  // Import the audit service function
  const { logAuditEvent } = await import('./audit-service');
  
  return await logAuditEvent({
    userId,
    userName,
    userEmail,
    action,
    module,
    entityType,
    entityId,
    ...(details || {}),
  });
}

export async function getRegistrationRequests(
  status?: RegistrationStatus,
  limit = 50
): Promise<RegistrationRecord[]> {
  let query = supabase
    .from('registration_requests')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

export async function updateRegistrationStatus(
  id: string,
  status: RegistrationStatus,
  adminNotes?: string,
  reviewedBy?: string
): Promise<RegistrationRecord> {
  const updateData: Record<string, unknown> = { status };

  if (status !== 'pending') {
    if (!reviewedBy?.trim()) {
      throw new Error('A signed-in platform reviewer is required to approve or reject this request.');
    }
    updateData.reviewed_at = new Date().toISOString();
    updateData.reviewed_by = reviewedBy;
  }

  if (adminNotes) {
    updateData.admin_notes = adminNotes;
  }

  const { data, error } = await supabase
    .from('registration_requests')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function deleteRegistrationRequest(id: string): Promise<void> {
  const { error } = await supabase
    .from('registration_requests')
    .delete()
    .eq('id', id);

  if (error) throw new Error(error.message);
}

export async function searchRegistrationRequests(query: string): Promise<RegistrationRecord[]> {
  const { data, error } = await supabase
    .from('registration_requests')
    .select('*')
    .or(`email.ilike.%${query}%,first_name.ilike.%${query}%,last_name.ilike.%${query}%,church_name.ilike.%${query}%`)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data || [];
}

export function getRegistrationStatusLabel(status: RegistrationStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending Review';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    default:
      return status;
  }
}

export function getRegistrationStats() {
  return {
    pending: 'pending',
    approved: 'approved',
    rejected: 'rejected',
  };
}