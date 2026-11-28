import { supabase } from '../supabase';
import { ValidationError } from '../errors';

export interface MemberFormData {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  location: string;
  groups: string[];
  status: string;
  joinDate?: string;
  birthday?: string;
  age?: number;
  gender?: string;
  maritalStatus?: string;
  membershipType?: string;
  photo?: string;
}

export interface MemberFilters {
  churchId?: string;
  status?: string;
  group?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

function toRow(data: MemberFormData, churchId?: string) {
  return {
    church_id: churchId || null,
    first_name: data.firstName,
    last_name: data.lastName,
    phone: data.phone,
    email: data.email || null,
    location: data.location || null,
    groups: data.groups,
    status: data.status,
    join_date: data.joinDate || null,
    birthday: data.birthday || null,
    age: data.age ?? null,
    gender: data.gender || null,
    marital_status: data.maritalStatus || null,
    membership_type: data.membershipType || null,
    photo: data.photo || null,
  };
}

export class MemberService {
  async createMember(memberData: MemberFormData, churchId?: string) {
    if (!memberData.firstName || !memberData.lastName || !memberData.phone) {
      throw new ValidationError('First name, last name, and phone are required', 'memberData');
    }

    const { data, error } = await supabase.from('members').insert(toRow(memberData, churchId)).select().single();
    if (error) throw error;
    return data;
  }

  async getMembers(filters: MemberFilters = {}) {
    let query = supabase.from('members').select('*');

    if (filters.churchId) query = query.eq('church_id', filters.churchId);
    if (filters.status) query = query.eq('status', filters.status);
    if (filters.group) query = query.contains('groups', [filters.group]);
    if (filters.search) {
      query = query.or(`first_name.ilike.%${filters.search}%,last_name.ilike.%${filters.search}%,email.ilike.%${filters.search}%`);
    }
    if (filters.limit) query = query.limit(filters.limit);
    if (filters.offset) query = query.range(filters.offset, filters.offset + (filters.limit || 10) - 1);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async getMemberById(memberId: string) {
    const { data, error } = await supabase.from('members').select('*').eq('id', memberId).single();
    if (error) throw error;
    return data;
  }

  async updateMember(memberId: string, updates: Partial<MemberFormData>) {
    const row: Record<string, unknown> = {};
    const fieldMap: Record<keyof MemberFormData, string> = {
      firstName: 'first_name', lastName: 'last_name', phone: 'phone', email: 'email',
      location: 'location', groups: 'groups', status: 'status', joinDate: 'join_date',
      birthday: 'birthday', age: 'age', gender: 'gender', maritalStatus: 'marital_status',
      membershipType: 'membership_type', photo: 'photo',
    };
    (Object.keys(updates) as (keyof MemberFormData)[]).forEach((key) => {
      const value = updates[key];
      if (value !== undefined) row[fieldMap[key]] = value;
    });

    const { data, error } = await supabase.from('members').update(row).eq('id', memberId).select().single();
    if (error) throw error;
    return data;
  }

  async deleteMember(memberId: string): Promise<void> {
    const { error } = await supabase.from('members').delete().eq('id', memberId);
    if (error) throw error;
  }

  async getMemberStatistics(churchId: string) {
    const [total, active, recent, statusRows, genderRows] = await Promise.all([
      supabase.from('members').select('*', { count: 'exact', head: true }).eq('church_id', churchId),
      supabase.from('members').select('*', { count: 'exact', head: true }).eq('church_id', churchId).eq('status', 'Active'),
      supabase.from('members').select('*', { count: 'exact', head: true }).eq('church_id', churchId)
        .gte('created_at', new Date(Date.now() - 30 * 864e5).toISOString()),
      supabase.from('members').select('status').eq('church_id', churchId),
      supabase.from('members').select('gender').eq('church_id', churchId),
    ]);

    const countBy = (rows: Array<Record<string, unknown>> | null, field: string) => {
      const result: Record<string, number> = {};
      rows?.forEach((row) => {
        const key = String(row[field] ?? 'Unknown');
        result[key] = (result[key] || 0) + 1;
      });
      return result;
    };

    return {
      totalMembers: total.count || 0,
      activeMembers: active.count || 0,
      newMembersThisMonth: recent.count || 0,
      membersByStatus: countBy(statusRows.data, 'status'),
      membersByGender: countBy(genderRows.data, 'gender'),
    };
  }

  async searchMembers(churchId: string, query: string, limit = 10) {
    const { data, error } = await supabase.from('members').select('*')
      .eq('church_id', churchId)
      .or(`first_name.ilike.%${query}%,last_name.ilike.%${query}%,email.ilike.%${query}%`)
      .limit(limit);
    if (error) throw error;
    return data || [];
  }

  async exportMembers(churchId: string, format: 'csv' | 'json' = 'csv'): Promise<string> {
    const members = await this.getMembers({ churchId });
    if (format === 'json') return JSON.stringify(members, null, 2);

    const headers = ['ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Status', 'Join Date'];
    const csvRows = [
      headers.join(','),
      ...members.map((m: Record<string, unknown>) => [
        m.id,
        `"${m.first_name || ''}"`,
        `"${m.last_name || ''}"`,
        `"${m.email || ''}"`,
        `"${m.phone || ''}"`,
        m.status,
        m.join_date || '',
      ].join(',')),
    ];
    return csvRows.join('\n');
  }
}
