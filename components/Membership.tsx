import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { z } from 'zod';
import { z } from 'zod';
import { Search, Plus, RefreshCw, Users, UserCheck, UserX, X } from 'lucide-react';
import { ErrorBoundary } from '../src/lib/shared/ErrorBoundary';
import { BaseButton } from '../src/lib/shared/BaseButton';
import { FormInput, useForm } from '../src/lib/shared/FormInput';
import { supabase } from '../src/lib/supabase';
import { MemberService } from '../src/lib/services/member-service';
import { MemberFormData } from '../src/lib/services/member-service';
import { ClientPageHeader } from './shared/ClientPageHeader';

const memberSchema = {
  firstName: { required: true, minLength: 2, message: 'First name must be at least 2 characters' },
  lastName: { required: true, minLength: 2, message: 'Last name must be at least 2 characters' },
  email: { type: 'email', message: 'Invalid email address' },
  phone: { required: true, pattern: /^[\d\s\-()]+$/, message: 'Invalid phone number' },
  location: { required: true, minLength: 2, message: 'Location is required' },
};

export function Membership({ churchId }: { churchId?: string } = {}) {
  const [formData, setFormData] = useState<MemberFormData>({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    location: '',
    groups: [],
    status: 'Active',
    joinDate: '',
    birthday: '',
    age: null,
    gender: '',
    maritalStatus: '',
    membershipType: '',
    photo: '',
  });
  

  const [memberRows, setMemberRows] = useState<Record<string, any>[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 25;
  const [showForm, setShowForm] = useState(false);

  const memberRequestId = useRef(0);

  const loadMembers = useCallback(async () => {
    const requestId = ++memberRequestId.current;
    if (!churchId) {
      setMemberRows([]);
      setDirectoryLoading(false);
      setDirectoryError('No church workspace is selected.');
      return;
    }
    setMemberRows([]);
    setDirectoryLoading(true);
    setDirectoryError(null);
    try {
      const rows: Record<string, any>[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.from('members').select('*')
          .eq('church_id', churchId).order('created_at', { ascending: false })
          .range(offset, offset + 999);
        if (error) throw error;
        rows.push(...(data || []));
        if (!data || data.length < 1000) break;
      }
      if (requestId === memberRequestId.current) setMemberRows(rows);
    } catch (error) {
      if (requestId === memberRequestId.current) {
        setDirectoryError(error instanceof Error ? error.message : 'Unable to load the congregation.');
      }
    } finally {
      if (requestId === memberRequestId.current) setDirectoryLoading(false);
    }
  }, [churchId]);

  useEffect(() => {
    void loadMembers();
    return () => { memberRequestId.current += 1; };
  }, [loadMembers]);

  const filteredMembers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return memberRows.filter((member) => {
      const name = [member.first_name, member.last_name].filter(Boolean).join(' ').toLowerCase();
      const matchesQuery = !query || name.includes(query) ||
        String(member.phone || '').toLowerCase().includes(query) ||
        String(member.email || '').toLowerCase().includes(query) ||
        String(member.location || '').toLowerCase().includes(query);
      return matchesQuery && (statusFilter === 'All' || String(member.status || '') === statusFilter);
    });
  }, [memberRows, searchTerm, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize));
  const paginatedMembers = useMemo(
    () => filteredMembers.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredMembers, currentPage, pageSize]
  );

  useEffect(() => { setCurrentPage(1); }, [searchTerm, statusFilter, churchId]);
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const memberCounts = useMemo(() => ({
    total: memberRows.length,
    active: memberRows.filter((member) => String(member.status || '').toLowerCase() === 'active').length,
    inactive: memberRows.filter((member) => String(member.status || '').toLowerCase() === 'inactive').length,
  }), [memberRows]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { values, errors, isSubmitting: validating, handleSubmit, handleInputChange } = useForm(
    formData,
    Object.keys(memberSchema).map(key => ({
      name: key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      type: key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text',
      required: memberSchema[key].required,
      placeholder: memberSchema[key].placeholder,
      validation: memberSchema[key].type === 'email' ? 
        z.string().email('Invalid email format') : 
        undefined,
    })),
    async (values) => {
      setIsSubmitting(true);
      setSubmitError(null);
      
      try {
        const memberService = new MemberService();
        await memberService.createMember(values, churchId);
        await loadMembers();
        setShowForm(false);
        setSubmitSuccess(true);
        
        // Reset form after successful submission
        setFormData({
          firstName: '',
          lastName: '',
          phone: '',
          email: '',
          location: '',
          groups: [],
          status: 'Active',
          joinDate: '',
          birthday: '',
          age: null,
          gender: '',
          maritalStatus: '',
          membershipType: '',
          photo: '',
        });
        
        // Hide success message after 3 seconds
        setTimeout(() => setSubmitSuccess(false), 3000);
      } catch (err) {
        console.error('Error creating member:', err);
        setSubmitError(err instanceof Error ? err.message : 'Failed to create member');
      } finally {
        setIsSubmitting(false);
      }
    }
  );

  const handleFormInputChange = (field: keyof MemberFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    handleInputChange(field, value);
  };

  if (submitSuccess) {
    return (
      <div className="imani-page imani-page--members mx-auto max-w-[1500px] space-y-6 pb-10">
        <div className="bg-white border border-[#dfe9e5] rounded-xl p-6 text-center">
          <svg className="mx-auto h-12 w-12 text-[#58726d]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="text-lg font-semibold text-[#173b3a] mt-2">Member added</h3>
          <p className="text-[#58726d] mt-1">The congregation directory has been updated.</p>
          <BaseButton 
            onClick={() => { setSubmitSuccess(false); setShowForm(true); }} 
            className="mt-4"
          >
            Add Another Member
          </BaseButton>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="imani-page imani-page--members mx-auto max-w-[1500px] space-y-6 pb-10">
        <ClientPageHeader
          title="Congregation"
          subtitle="Manage member records, contact details and membership status."
          actions={<button type="button" onClick={() => setShowForm((open) => !open)} className="inline-flex items-center gap-2 rounded-lg bg-[#173b3a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#102d2d]">{showForm ? <X size={16} /> : <Plus size={16} />}{showForm ? 'Close form' : 'Add member'}</button>}
        />
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[{label:'Total members',value:memberCounts.total,Icon:Users},{label:'Active members',value:memberCounts.active,Icon:UserCheck},{label:'Inactive members',value:memberCounts.inactive,Icon:UserX}].map(({label,value,Icon}) => (
            <div key={label} className="rounded-xl border border-[#dfe9e5] bg-white px-5 py-4">
              <div className="flex items-center justify-between text-sm text-[#58726d]"><span>{label}</span><Icon size={18}/></div>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-[#173b3a]">{value.toLocaleString()}</p>
            </div>
          ))}
        </section>
        <section className="overflow-hidden rounded-xl border border-[#dfe9e5] bg-white">
          <div className="flex flex-col gap-3 border-b border-[#dfe9e5] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h3 className="font-semibold text-[#173b3a]">Member directory</h3><p className="mt-1 text-xs text-[#58726d]">{filteredMembers.length} matching records</p></div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#78908a]"/><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} aria-label="Search member directory" placeholder="Search name, phone or email" className="w-full rounded-lg border border-[#dfe9e5] py-2.5 pl-9 pr-3 text-sm sm:w-64"/></label>
              <select aria-label="Filter by member status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-lg border border-[#dfe9e5] bg-white px-3 py-2.5 text-sm"><option>All</option><option>Active</option><option>Inactive</option><option>Visitor</option><option>Youth</option><option>Deceased</option><option>Archived</option></select>
              <button type="button" onClick={() => void loadMembers()} disabled={directoryLoading} aria-label="Refresh member directory" className="rounded-lg border border-[#dfe9e5] px-3 py-2 text-[#173b3a] disabled:opacity-50"><RefreshCw size={16} className={directoryLoading ? 'animate-spin' : ''}/></button>
            </div>
          </div>
          {directoryError && <p role="alert" className="m-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{directoryError}</p>}
          {directoryLoading ? <div className="space-y-3 p-6" aria-busy="true">{[1,2,3,4].map((n) => <div key={n} className="h-9 animate-pulse rounded bg-[#f1f5f3]"/>)}</div> : filteredMembers.length ? (
            <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-[#f7faf9] text-xs uppercase tracking-wide text-[#58726d]"><tr><th scope="col" className="px-5 py-3">Member</th><th scope="col" className="px-5 py-3">Contact</th><th scope="col" className="px-5 py-3">Location</th><th scope="col" className="px-5 py-3">Status</th><th scope="col" className="px-5 py-3">Joined</th></tr></thead>
              <tbody className="divide-y divide-[#edf2ef]"> {paginatedMembers.map((member) => <tr key={member.id} className="hover:bg-[#fbfdfc]">
                <td className="px-5 py-3"><p className="font-medium text-[#173b3a]">{[member.first_name,member.last_name].filter(Boolean).join(' ') || 'Unnamed member'}</p><p className="mt-0.5 text-xs text-[#78908a]">{member.membership_type || 'Membership type not set'}</p></td>
                <td className="px-5 py-3"><p>{member.phone || '—'}</p><p className="mt-0.5 text-xs text-[#78908a]">{member.email || '—'}</p></td>
                <td className="px-5 py-3 text-[#58726d]">{member.location || '—'}</td>
                <td className="px-5 py-3"><span className="rounded-md bg-[#e8f0ee] px-2.5 py-1 text-xs font-semibold text-[#173b3a]">{member.status || 'Unknown'}</span></td>
                <td className="px-5 py-3 text-[#58726d]">{member.join_date ? new Date(member.join_date).toLocaleDateString('en-GB') : '—'}</td>
              </tr>)}</tbody>
            </table></div>
          ) : <div className="px-6 py-12 text-center"><Users size={28} className="mx-auto text-[#9aada7]"/><p className="mt-3 text-sm font-semibold text-[#173b3a]">{memberRows.length ? 'No matching members' : 'No members registered yet'}</p><p className="mt-1 text-sm text-[#58726d]">Try a different search or add your first member.</p></div>}
          {filteredMembers.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-[#dfe9e5] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#58726d]" role="status">
                Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredMembers.length)} of {filteredMembers.length} members
              </p>
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Previous member page" disabled={currentPage <= 1} onClick={() => setCurrentPage(page => Math.max(1, page - 1))} className="min-h-10 rounded-lg border border-[#dfe9e5] px-3 text-sm font-medium text-[#173b3a] disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
                <span className="min-w-20 text-center text-sm tabular-nums text-[#58726d]">Page {currentPage} of {totalPages}</span>
                <button type="button" aria-label="Next member page" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))} className="min-h-10 rounded-lg border border-[#dfe9e5] px-3 text-sm font-medium text-[#173b3a] disabled:cursor-not-allowed disabled:opacity-40">Next</button>
              </div>
            </div>
          )}
        </section>
        <h1 className="sr-only">Add New Member</h1>
        
        {submitError && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error</h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>{submitError}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {showForm && <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-[#dfe9e5] bg-white p-5 sm:p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormInput
              label="First Name"
              value={values.firstName}
              onChange={(value) => handleFormInputChange('firstName', value)}
              error={errors.firstName}
              required
            />
            
            <FormInput
              label="Last Name"
              value={values.lastName}
              onChange={(value) => handleFormInputChange('lastName', value)}
              error={errors.lastName}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormInput
              label="Email"
              type="email"
              value={values.email}
              onChange={(value) => handleFormInputChange('email', value)}
              error={errors.email}
            />
            
            <FormInput
              label="Phone"
              type="tel"
              value={values.phone}
              onChange={(value) => handleFormInputChange('phone', value)}
              error={errors.phone}
              required
            />
          </div>

          <FormInput
            label="Location"
            value={values.location}
            onChange={(value) => handleFormInputChange('location', value)}
            error={errors.location}
            required
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormInput
              label="Join Date"
              type="date"
              value={values.joinDate}
              onChange={(value) => handleFormInputChange('joinDate', value)}
            />
            
            <FormInput
              label="Birthday"
              type="date"
              value={values.birthday}
              onChange={(value) => handleFormInputChange('birthday', value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Gender
              </label>
              <select
                value={values.gender || ''}
                onChange={(e) => handleFormInputChange('gender', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Marital Status
              </label>
              <select
                value={values.maritalStatus || ''}
                onChange={(e) => handleFormInputChange('maritalStatus', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Select status</option>
                <option value="Single">Single</option>
                <option value="Married">Married</option>
                <option value="Widowed">Widowed</option>
                <option value="Divorced">Divorced</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Membership Type
              </label>
              <select
                value={values.membershipType || ''}
                onChange={(e) => handleFormInputChange('membershipType', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Select type</option>
                <option value="Full Member">Full Member</option>
                <option value="Probation">Probation</option>
                <option value="Associate">Associate</option>
                <option value="Clergy">Clergy</option>
                <option value="Non-Communicant">Non-Communicant</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Status
              </label>
              <select
                value={values.status}
                onChange={(e) => handleFormInputChange('status', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Visitor">Visitor</option>
                <option value="Youth">Youth</option>
                <option value="Deceased">Deceased</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Photo URL (optional)
            </label>
            <input
              type="url"
              value={values.photo || ''}
              onChange={(e) => handleFormInputChange('photo', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="https://example.com/photo.jpg"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <BaseButton
              type="button"
              variant="secondary"
              onClick={() => {
                setFormData({
                  firstName: '',
                  lastName: '',
                  phone: '',
                  email: '',
                  location: '',
                  groups: [],
                  status: 'Active',
                  joinDate: '',
                  birthday: '',
                  age: null,
                  gender: '',
                  maritalStatus: '',
                  membershipType: '',
                  photo: '',
                });
                setSubmitError(null);
              }}
            >
              Cancel
            </BaseButton>
            <BaseButton
              type="submit"
              disabled={validating || isSubmitting}
              loading={isSubmitting}
            >
              {isSubmitting ? 'Creating Member...' : 'Create Member'}
            </BaseButton>
          </div>
        </form>}
      </div>
    </ErrorBoundary>
  );
}
export default Membership;
