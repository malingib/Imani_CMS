import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  Building2, Search, Plus, Network,
  ExternalLink, ShieldX, CheckCircle2, AlertTriangle,
  Clock, X, PackageCheck, Loader2,
  Download, Database,
  User, Mail, MapPin, CreditCard,
  Smartphone, RefreshCw
} from 'lucide-react';
import { supabase } from '../src/lib/supabase';
import { useChurch } from '../src/lib/church-context';
import { createTenantsService, type ChurchRecord } from '../src/lib/tenants-service';
import { useDialogAccessibility } from '../src/lib/use-dialog-accessibility';

const tenantsService = createTenantsService(supabase);

const STATUS_DISPLAY: Record<string, string> = {
  active: 'Active',
  suspended: 'Suspended',
  trialing: 'Trialing',
  onboarding: 'Onboarding',
};

const TIER_DISPLAY: Record<string, string> = {
  basic: 'Basic',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

interface TenantRegistryProps {
  onImpersonate: (churchId: string) => void;
}

const TenantRegistry: React.FC<TenantRegistryProps> = ({ onImpersonate }) => {
  const { activeChurchId, fetchChurches: refreshChurchContext } = useChurch();
  const [churches, setChurches] = useState<ChurchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [tierFilter, setTierFilter] = useState('All');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedChurch, setSelectedChurch] = useState<ChurchRecord | null>(null);
  const tenantProfileDialogRef = useDialogAccessibility(Boolean(selectedChurch), () => setSelectedChurch(null));
  const [suspensionConfirm, setSuspensionConfirm] = useState<ChurchRecord | null>(null);
  const suspendTenantDialogRef = useDialogAccessibility(Boolean(suspensionConfirm), () => setSuspensionConfirm(null));
  const [isSuspending, setIsSuspending] = useState(false);
  const [isReactivating, setIsReactivating] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [registryMessage, setRegistryMessage] = useState<{ tone: 'success' | 'warning' | 'error'; text: string } | null>(null);

  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newTier, setNewTier] = useState<'basic' | 'pro' | 'enterprise'>('basic');
  const [createError, setCreateError] = useState('');

  const fetchChurches = async (): Promise<boolean> => {
    setLoading(true);
    try {
      const data = await tenantsService.listChurchesWithMemberCounts();
      setChurches(data.filter(church => church.status !== 'archived'));
      await refreshChurchContext();
      setRegistryMessage(previous => previous?.tone === 'error' ? null : previous);
      return true;
    } catch (error) {
      setRegistryMessage({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to load church workspaces.' });
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void fetchChurches(); }, [activeChurchId]);

  const addDialogRef = useRef<HTMLDivElement>(null);
  const addOpenerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!showAddModal) return;
    const dialog = addDialogRef.current;
    if (!dialog) return;
    const previousFocus = addOpenerRef.current;
    const getFocusable = (): HTMLElement[] => Array.from(dialog.querySelectorAll(
      'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
    )).filter((element): element is HTMLElement =>
      element instanceof HTMLElement && !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true'
    );
    getFocusable()[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowAddModal(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = getFocusable();
      if (!items.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [showAddModal]);

  const filteredChurches = useMemo(() => {
    return churches.filter(c => {
      const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.slug.includes(searchTerm);
      const matchesStatus = statusFilter === 'All' || STATUS_DISPLAY[c.status] === statusFilter;
      const matchesTier = tierFilter === 'All' || TIER_DISPLAY[c.tier] === tierFilter;
      return matchesSearch && matchesStatus && matchesTier;
    });
  }, [searchTerm, statusFilter, tierFilter, churches]);

  const handleExportCSV = () => {
    const csvCell = (value: unknown) => {
      const raw = String(value ?? '');
      const safe = /^[=+@\\-]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const headers = ['ID', 'Church Name', 'Workspace Slug', 'Plan', 'Status', 'Members'].map(csvCell).join(',');
    const rows = filteredChurches.map(church => [church.id, church.name, church.slug, TIER_DISPLAY[church.tier] || church.tier, STATUS_DISPLAY[church.status] || church.status, church.memberCount || 0].map(csvCell).join(',')).join('\\n');
    const blob = new Blob([[headers, rows].filter(Boolean).join('\\n')], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `church_workspaces_${new Date().toISOString().split('T')[0]}.csv`;
    anchor.click();
    window.URL.revokeObjectURL(url);
  };

  const handleToggleStatus = async (church: ChurchRecord) => {
    if (church.status === 'suspended') {
      setIsReactivating(church.id);
      setRegistryMessage(null);
      try {
        await tenantsService.updateChurchStatus(church, 'active');
        const refreshed = await fetchChurches();
        if (refreshed) setRegistryMessage({ tone: 'success', text: `${church.name} has been reactivated.` });
      } catch (error) {
        setRegistryMessage({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to reactivate this workspace.' });
      } finally {
        setIsReactivating(null);
      }
      return;
    }
    setSuspensionConfirm(church);
  };

  const handleConfirmSuspend = async () => {
    if (!suspensionConfirm) return;
    setIsSuspending(true);
    setRegistryMessage(null);
    try {
      const church = suspensionConfirm;
      await tenantsService.updateChurchStatus(church, 'suspended');
      setSuspensionConfirm(null);
      const refreshed = await fetchChurches();
      if (refreshed) setRegistryMessage({ tone: 'success', text: `${church.name} has been suspended.` });
    } catch (error) {
      setRegistryMessage({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to suspend this workspace.' });
    } finally {
      setIsSuspending(false);
    }
  };

  const handleCreateChurch = async () => {
    if (isCreating) return;
    setCreateError('');
    if (!newName.trim()) { setCreateError('Church name is required'); return; }
    if (newEmail.trim() && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(newEmail.trim())) {
      setCreateError('Enter a valid administrator email address.');
      return;
    }
    setIsCreating(true);
    try {
      const created = await tenantsService.createChurchWithDefaults({
        name: newName,
        slug: newSlug || undefined,
        tier: newTier,
        adminEmail: newEmail.trim() || undefined,
      });
      setShowAddModal(false);
      setNewName('');
      setNewSlug('');
      setNewEmail('');
      if (created.invitationEmailStatus === 'sent') {
        setRegistryMessage({ tone: 'success', text: `Workspace created and an administrator invitation was emailed to ${newEmail.trim()}.` });
      } else if (created.invitationEmailStatus === 'failed') {
        setRegistryMessage({ tone: 'warning', text: `Workspace created, but the invitation email could not be sent. ${created.invitationEmailError || 'Resend the invitation from staff administration.'}` });
      } else {
        setRegistryMessage({ tone: 'success', text: 'Workspace created. Add an administrator invitation from staff administration when ready.' });
      }
      await fetchChurches();
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : 'Failed to create church workspace.');
    } finally {
      setIsCreating(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return { dot: 'bg-emerald-500 animate-pulse', text: 'text-emerald-600' };
      case 'trialing': return { dot: 'bg-indigo-500', text: 'text-indigo-600' };
      case 'onboarding': return { dot: 'bg-amber-500', text: 'text-amber-600' };
      case 'suspended': return { dot: 'bg-slate-400', text: 'text-slate-400' };
      default: return { dot: 'bg-rose-500', text: 'text-rose-500' };
    }
  };

  const getTierStyle = (tier: string) => {
    if (tier === 'enterprise') return 'bg-[#e8f0ee] text-[#173b3a] border-[#dfe9e5]';
    if (tier === 'pro') return 'bg-[#fbf4e8] text-[#946f32] border-[#e7d8b7]';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col items-start justify-between gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
               <Network size={18} />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Tenant Registry</h2>
          </div>
          <p className="text-sm text-slate-600">Manage church workspaces, trial status, and platform plans.</p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={event => { addOpenerRef.current = event.currentTarget; setShowAddModal(true); }}
            className="flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-brand-primary px-3.5 text-sm font-semibold text-white hover:bg-brand-indigo"
          >
            <Plus size={18} /> Create church workspace
          </button>
          <button
            onClick={handleExportCSV}
            className="flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download size={18} /> Export Master CSV
          </button>
          <div className="flex h-10 items-center rounded-md border border-slate-200 px-3 text-xs text-slate-500">Multi-tenant client registry</div>
        </div>
      </div>

      {registryMessage && (
        <div role={registryMessage.tone === 'error' ? 'alert' : 'status'} aria-live={registryMessage.tone === 'error' ? 'assertive' : 'polite'} className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${registryMessage.tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-900' : registryMessage.tone === 'warning' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
          <span>{registryMessage.text}</span>
          <button type="button" aria-label="Dismiss registry message" onClick={() => setRegistryMessage(null)} className="min-h-10 rounded-md p-2 hover:bg-black/5"><X size={16} aria-hidden="true" /></button>
        </div>
      )}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden min-h-[600px] flex flex-col">
        <div className="p-6 border-b border-slate-100 bg-slate-50/30 flex flex-col xl:flex-row items-center justify-between gap-6">
          <div className="relative flex-1 w-full xl:max-w-xl">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              aria-label="Search church workspaces" placeholder="Search by church name or workspace slug..."
              className="w-full pl-12 pr-6 py-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-brand-primary shadow-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex gap-3 w-full xl:w-auto">
            <select
              className="px-6 py-4 bg-white border border-slate-200 rounded-2xl text-[10px] font-black uppercase outline-none"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Suspended">Suspended</option>
              <option value="Trialing">Trialing</option>
              <option value="Onboarding">Onboarding</option>
            </select>
            <select
              className="px-6 py-4 bg-white border border-slate-200 rounded-2xl text-[10px] font-black uppercase outline-none cursor-pointer"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="All">All Tiers</option>
              <option value="Basic">Basic</option>
              <option value="Pro">Pro</option>
              <option value="Enterprise">Enterprise</option>
            </select>
            <button onClick={fetchChurches} className="px-4 py-4 bg-white border border-slate-200 rounded-2xl text-slate-400 hover:text-brand-primary transition-all">
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-32">
              <Loader2 className="animate-spin text-brand-primary" size={40} />
            </div>
          ) : (
            <table className="w-full text-left min-w-[920px]">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-400 font-black tracking-widest border-b border-slate-100">
                <tr>
                  <th scope="col" className="px-5 py-4">Church</th>
                  <th scope="col" className="px-5 py-4">Workspace slug</th>
                  <th scope="col" className="px-5 py-4">Tier</th>
                  <th scope="col" className="px-5 py-4">Members</th>
                  <th scope="col" className="px-5 py-4">Status</th>
                  <th scope="col" className="px-10 py-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredChurches.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-16 text-center text-sm text-slate-500">
                      No church workspaces match the current filters.
                    </td>
                  </tr>
                )}
                {filteredChurches.map((c) => {
                  const sc = getStatusColor(c.status);
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      <td className="px-5 py-5">
                        <div className="flex items-center gap-4">
                           <div className="p-3 bg-brand-primary/5 text-brand-primary rounded-xl shadow-sm">
                              <Building2 size={20}/>
                           </div>
                           <div>
                              <p className="font-black text-slate-800 text-base">{c.name}</p>
                           </div>
                        </div>
                      </td>
                      <td className="px-5 py-5">
                        <code className="whitespace-nowrap px-3 py-1 bg-slate-100 text-brand-primary rounded-lg text-[10px] font-black uppercase tracking-widest border border-slate-200">
                           {c.slug}
                        </code>
                      </td>
                      <td className="px-5 py-5">
                        <span className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm border ${getTierStyle(c.tier)}`}>
                           {TIER_DISPLAY[c.tier] || c.tier}
                        </span>
                      </td>
                      <td className="px-5 py-5">
                        <div className="flex items-center gap-2 text-[10px] font-black uppercase text-slate-500">
                           <Database size={14} className="text-slate-300"/>
                           {c.memberCount?.toLocaleString() || 0}
                        </div>
                      </td>
                      <td className="px-5 py-5">
                         <div className="flex items-center gap-3">
                            <div className={`w-2.5 h-2.5 rounded-full ${sc.dot}`}/>
                            <span className={`text-[10px] font-black uppercase tracking-widest ${sc.text}`}>
                              {STATUS_DISPLAY[c.status] || c.status}
                            </span>
                         </div>
                      </td>
                      <td className="px-5 py-5 text-right relative">
                        <div className="flex items-center justify-end gap-2">
                            <button type="button" onClick={() => setSelectedChurch(c)} aria-label={`View ${c.name} details`} className="min-h-10 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Details</button>
                           {c.status === 'suspended' ? (
                             <button
                               onClick={() => void handleToggleStatus(c)}
                               className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 hover:text-white transition-all shadow-sm border border-emerald-100"
                             >
                                {isReactivating === c.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14}/>} {isReactivating === c.id ? 'Activating…' : 'Activate'}
                             </button>
                           ) : (
                             <button
                               onClick={() => handleToggleStatus(c)}
                               className="flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-rose-600 hover:text-white transition-all shadow-sm border border-rose-100"
                             >
                                <ShieldX size={14}/> Suspend
                             </button>
                           )}
                           <button
                            onClick={() => onImpersonate(c.id)}
                            disabled={c.status === 'suspended'}
                            className="p-3 bg-white border border-slate-100 text-slate-400 rounded-xl hover:bg-brand-primary hover:text-white transition-all shadow-sm disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-400"
                            title={c.status === 'suspended' ? 'Suspended workspaces cannot be opened' : 'Open this church workspace as platform owner'}
                            aria-label={c.status === 'suspended' ? 'Suspended workspace unavailable' : 'Open client workspace as superadmin'}
                           >
                              <ExternalLink size={16}/>
                           </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Tenant Detail Side Panel */}
      {selectedChurch && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[500] flex justify-end">
           <div ref={tenantProfileDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tenant-profile-title" className="bg-white w-full max-w-2xl h-full shadow-sm animate-in slide-in-from-right duration-300 flex flex-col border-l border-white/20">
              <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                 <div className="flex items-center gap-4">
                    <div className="p-3 bg-brand-primary text-white rounded-xl shadow-sm"><Building2 size={24}/></div>
                    <div>
                       <h3 id="tenant-profile-title" className="text-2xl font-black text-slate-800 uppercase tracking-tight">{selectedChurch.name}</h3>
                       <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-1">Tenant Profile</p>
                    </div>
                 </div>
                 <button type="button" aria-label="Close tenant profile" onClick={() => setSelectedChurch(null)} className="p-3 bg-white border border-slate-200 text-slate-400 rounded-xl hover:text-rose-500 transition-all shadow-sm"><X size={20}/></button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-12 no-scrollbar">
                 {/* Identity Summary */}
                 <section className="grid grid-cols-2 gap-6">
                    {selectedChurch.email && (
                      <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-3">
                         <div className="flex items-center gap-2 text-brand-primary">
                            <Mail size={16}/>
                            <span className="text-[10px] font-black uppercase tracking-widest">Contact Email</span>
                         </div>
                         <p className="text-sm font-bold text-slate-800 truncate">{selectedChurch.email}</p>
                      </div>
                    )}
                    {selectedChurch.phone && (
                      <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-3">
                         <div className="flex items-center gap-2 text-brand-primary">
                            <Smartphone size={16}/>
                            <span className="text-[10px] font-black uppercase tracking-widest">Phone</span>
                         </div>
                         <p className="text-sm font-bold text-slate-800">{selectedChurch.phone}</p>
                      </div>
                    )}
                    {selectedChurch.address && (
                      <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-3">
                         <div className="flex items-center gap-2 text-brand-primary">
                            <MapPin size={16}/>
                            <span className="text-[10px] font-black uppercase tracking-widest">Address</span>
                         </div>
                         <p className="text-sm font-bold text-slate-800">{selectedChurch.address}</p>
                      </div>
                    )}
                    <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-3">
                       <div className="flex items-center gap-2 text-brand-primary">
                          <User size={16}/>
                          <span className="text-[10px] font-black uppercase tracking-widest">Members</span>
                       </div>
                       <p className="text-sm font-bold text-slate-800">{selectedChurch.memberCount?.toLocaleString() || 0}</p>
                    </div>
                 </section>

                 {/* Subscription Details */}
                 <section className="space-y-6">
                    <h4 className="text-sm font-black uppercase text-slate-400 tracking-[0.2em] flex items-center gap-2">
                       <CreditCard size={16} className="text-brand-gold"/> Subscription
                    </h4>
                    <div className="bg-slate-900 rounded-xl p-5 space-y-6 relative overflow-hidden group">
                       <div className="relative z-10 flex justify-between items-start text-white">
                          <div>
                             <p className="text-[10px] font-black uppercase tracking-widest text-indigo-300">Tier</p>
                             <h5 className="text-3xl font-black mt-1 uppercase">{TIER_DISPLAY[selectedChurch.tier] || selectedChurch.tier}</h5>
                          </div>
                          <div className="text-right">
                             <p className="text-[10px] font-black uppercase tracking-widest text-indigo-300">Status</p>
                             <h5 className="text-2xl font-black mt-1 text-brand-gold">{STATUS_DISPLAY[selectedChurch.status] || selectedChurch.status}</h5>
                          </div>
                       </div>
                       <div className="relative z-10 grid grid-cols-2 gap-4">
                          <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                             <p className="text-[8px] font-black uppercase text-indigo-200">Created</p>
                             <p className="text-xs font-bold text-white mt-1">{new Date(selectedChurch.created_at).toLocaleDateString()}</p>
                          </div>
                          <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                             <p className="text-[8px] font-black uppercase text-indigo-200">Trial Ends</p>
                             <p className="text-xs font-bold text-white mt-1">
                               {selectedChurch.trial_end_date ? new Date(selectedChurch.trial_end_date).toLocaleDateString() : 'N/A'}
                             </p>
                          </div>
                       </div>
                    </div>
                 </section>
              </div>

              <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex gap-4">
                 <button
                  onClick={() => { handleToggleStatus(selectedChurch); setSelectedChurch(null); }}
                  className={`flex-1 py-5 rounded-2xl font-black uppercase text-xs tracking-widest shadow-sm transition-all flex items-center justify-center gap-2 ${selectedChurch.status === 'suspended' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-rose-50 text-rose-600 border border-rose-100 hover:bg-rose-600 hover:text-white'}`}
                 >
                    {selectedChurch.status === 'suspended' ? <><CheckCircle2 size={16}/> Activate client</> : <><ShieldX size={16}/> Suspend client</>}
                 </button>
                 <button
                  type="button"
                  disabled={selectedChurch.status === 'suspended'}
                  onClick={() => { onImpersonate(selectedChurch.id); setSelectedChurch(null); }}
                  aria-label={selectedChurch.status === 'suspended' ? 'Suspended workspace unavailable' : 'Open workspace'}
                  className="flex-1 py-5 bg-brand-primary text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-sm hover:bg-brand-indigo transition-all flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
                 >
                    <ExternalLink size={16}/> Open workspace
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Suspension Confirmation Dialog */}
      {suspensionConfirm && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[700] flex items-center justify-center p-4">
           <div ref={suspendTenantDialogRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="suspend-tenant-title" className="bg-white rounded-xl w-full max-w-md shadow-sm p-6 space-y-10 animate-in zoom-in-95 duration-200 text-center border border-white/20">
              <div className="w-24 h-24 bg-rose-50 rounded-xl flex items-center justify-center mx-auto text-rose-500 shadow-inner">
                 <ShieldX size={48}/>
              </div>
              <div className="space-y-4">
                 <h3 id="suspend-tenant-title" className="text-3xl font-black text-slate-800 uppercase tracking-tight leading-tight">Suspend Tenant</h3>
                 <p className="text-slate-500 font-medium text-base leading-relaxed">
                   You are about to suspend <span className="text-slate-900 font-black">{suspensionConfirm.name}</span>. Their workspace access will be suspended until a platform owner reactivates it.
                 </p>
              </div>
              <div className="flex flex-col gap-4">
                 <button
                   disabled={isSuspending}
                   onClick={handleConfirmSuspend}
                   className="w-full py-5 bg-rose-500 text-white rounded-[1.5rem] font-black text-xs uppercase tracking-widest shadow-sm shadow-rose-200 hover:bg-rose-600 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                 >
                   {isSuspending ? <Loader2 className="animate-spin" size={20}/> : <ShieldX size={20}/>}
                   Confirm Suspension
                 </button>
                 <button onClick={() => setSuspensionConfirm(null)} className="w-full py-5 bg-slate-50 text-slate-400 rounded-[1.5rem] font-black text-xs uppercase tracking-widest hover:bg-slate-100 transition-all">Cancel & Return</button>
              </div>
           </div>
        </div>
      )}

      {/* Add Parish Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[500] flex items-center justify-center p-4">
           <div ref={addDialogRef} role="dialog" aria-modal="true" aria-labelledby="provision-parish-title" aria-describedby="create-tenant-description" tabIndex={-1} className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-sm animate-in zoom-in-95 duration-200 border border-slate-200">
              <div className="p-5 sm:p-6 lg:p-8 space-y-6">
                 <div className="flex justify-between items-start">
                    <div className="flex items-center gap-5">
                       <div className="p-4 bg-brand-primary text-white rounded-[1.5rem] shadow-sm">
                          <Plus size={32}/>
                       </div>
                       <div>
                          <h3 id="provision-parish-title" className="text-xl font-semibold tracking-tight text-slate-900">Create church workspace</h3>
                          <p id="create-tenant-description" className="mt-1 text-sm text-slate-600">Set up the church workspace and optional administrator access</p>
                       </div>
                    </div>
                    <button type="button" aria-label="Close church workspace form" onClick={() => setShowAddModal(false)} className="p-3 bg-slate-50 text-slate-400 hover:text-rose-500 rounded-3xl transition-all"><X size={24}/></button>
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-2">
                       <label htmlFor="tenant-name" className="text-sm font-medium text-slate-700">Church name</label>
                       <input id="tenant-name" required className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-brand-primary shadow-inner"
                         placeholder="e.g. Nairobi Central"
                         value={newName}
                         onChange={(e) => { setNewName(e.target.value); setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')); }}
                       />
                    </div>
                    <div className="space-y-2">
                       <label htmlFor="tenant-slug" className="text-[10px] font-black uppercase text-slate-400 ml-2">Workspace slug</label>
                       <div className="relative">
                          <input id="tenant-slug" aria-describedby="tenant-slug-help" className="w-full p-4 px-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-brand-primary shadow-inner"
                            placeholder="nairobi-central"
                            value={newSlug}
                            onChange={(e) => setNewSlug(e.target.value)}
                          />
                       </div>
                        <p id="tenant-slug-help" className="text-xs text-slate-500">Lowercase letters, numbers, and single hyphens. This is an internal workspace identifier, not a provisioned DNS subdomain.</p>
                    </div>
                    <div className="space-y-2">
                       <label htmlFor="tenant-admin-email" className="text-[10px] font-black uppercase text-slate-400 ml-2">Initial administrator email (optional)</label>
                       <input id="tenant-admin-email" type="email" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-brand-primary shadow-inner"
                         placeholder="admin@church.org"
                         value={newEmail}
                         onChange={(e) => setNewEmail(e.target.value)}
                       />
                    </div>
                    <div className="space-y-2">
                       <label htmlFor="tenant-tier" className="text-[10px] font-black uppercase text-slate-400 ml-2">Plan</label>
                       <select id="tenant-tier" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none"
                         value={newTier}
                         onChange={(e) => setNewTier(e.target.value as 'basic' | 'pro' | 'enterprise')}
                       >
                          <option value="basic">Basic (Trial)</option>
                          <option value="pro">Pro (Monthly)</option>
                          <option value="enterprise">Enterprise (Contract)</option>
                       </select>
                    </div>
                 </div>

                 {createError && (
                   <div role="alert" className="p-4 bg-rose-50 border border-rose-100 rounded-lg flex items-center gap-2 text-rose-700 text-sm">
                     <AlertTriangle size={14} /> {createError}
                   </div>
                 )}

                 <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                    <CheckCircle2 className="text-emerald-500 shrink-0 mt-1" size={20}/>
                    <p className="text-[11px] text-slate-600 font-medium leading-relaxed">A 14-day trial workspace will be created. If an administrator email is provided, Imani creates an invitation and attempts email delivery. Delivery failures are shown so the invitation can be resent.</p>
                 </div>

                 <div className="flex gap-4">
                    <button onClick={() => setShowAddModal(false)} className="flex-1 py-5 font-black text-slate-400 hover:bg-slate-50 rounded-2xl uppercase text-xs tracking-widest transition-all">Cancel</button>
                    <button
                       onClick={handleCreateChurch} disabled={isCreating}
                       className="flex-[2] py-5 bg-brand-primary text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-sm hover:bg-brand-indigo transition-all flex items-center justify-center gap-3"
                    >
                       {isCreating ? <Loader2 size={18} className="animate-spin" /> : <PackageCheck size={18}/>} {isCreating ? 'Creating workspace…' : 'Create workspace'}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default TenantRegistry;
