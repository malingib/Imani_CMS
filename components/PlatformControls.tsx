import React, { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, CreditCard, LoaderCircle, RefreshCw, Save, ShieldAlert, SlidersHorizontal, UploadCloud } from 'lucide-react';
import { supabase } from '../src/lib/supabase';

type ChurchControl = {
  id: string; name: string; tier: string; status: string; billing_status: string;
  monthly_fee: number; billing_currency: string; billing_period_end: string | null;
  suspended_at: string | null; suspension_reason: string | null; restrictions: Record<string, boolean>;
  minimum_client_version: string | null; latest_client_version: string | null;
};
type Release = { id: string; version: string; title: string; notes: string; release_channel: string; status: string; published_at: string | null; created_at: string };
type ActivityLog = { id: string; action: string; user_name: string; module: string; severity: string; timestamp: string; metadata: Record<string, unknown> | null; church_id: string | null };

type Draft = {
  tier: string; billingStatus: string; fee: string; billingDate: string; suspensionReason: string;
};

const CHURCH_FIELDS = 'id,name,tier,status,billing_status,monthly_fee,billing_currency,billing_period_end,suspended_at,suspension_reason,restrictions,minimum_client_version,latest_client_version';

const RESTRICTIONS = [
  { key: 'members', label: 'Membership management', description: 'Create, edit, import and export member records.' },
  { key: 'finance', label: 'Finance and giving', description: 'Transactions, budgets, giving and financial reports.' },
  { key: 'communications', label: 'Communications', description: 'Church-wide announcements and messaging tools.' },
  { key: 'events', label: 'Events and groups', description: 'Manage events, attendance and ministry groups.' },
] as const;

const draftFor = (church: ChurchControl): Draft => ({
  tier: church.tier || 'basic',
  billingStatus: church.billing_status || 'trial',
  fee: String(church.monthly_fee ?? 0),
  billingDate: church.billing_period_end ? church.billing_period_end.slice(0, 10) : '',
  suspensionReason: church.suspension_reason || '',
});

const PlatformControls: React.FC = () => {
  const [churches, setChurches] = useState<ChurchControl[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [releases, setReleases] = useState<Release[]>([]);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [version, setVersion] = useState('');
  const [releaseTitle, setReleaseTitle] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [releaseChannel, setReleaseChannel] = useState('stable');
  const [releaseStatus, setReleaseStatus] = useState('draft');

  const load = useCallback(async () => {
    setLoading(true); setError(''); setNotice('');
    try {
      const { data: churchData, error: churchError } = await supabase
        .from('churches').select(CHURCH_FIELDS).order('name');
      if (churchError) throw churchError;
      const list = (churchData || []) as ChurchControl[];
      setChurches(list);
      setDrafts(Object.fromEntries(list.map(church => [church.id, draftFor(church)])));

      const { data: releaseData, error: releaseError } = await supabase
        .from('platform_releases').select('*').order('created_at', { ascending: false });
      if (releaseError) throw releaseError;
      setReleases((releaseData || []) as Release[]);

      const { data: activityData, error: activityError } = await supabase
        .from('audit_logs')
        .select('id,action,user_name,module,severity,timestamp,metadata,church_id')
        .order('timestamp', { ascending: false }).limit(100);
      if (activityError) throw activityError;
      setActivity((activityData || []) as ActivityLog[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load platform controls.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const recordAudit = async (churchId: string | null, action: string, metadata: Record<string, unknown>) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from('audit_logs').insert({
        church_id: churchId, user_id: user?.id ?? null,
        user_name: user?.email ?? 'Superadmin', action,
        module: 'PLATFORM_SETTINGS', severity: 'WARN', metadata,
      });
    } catch (auditError) {
      console.warn('Platform action audit could not be written', auditError);
    }
  };

  const saveChurch = async (churchId: string, patch: Record<string, unknown>, message: string) => {
    setSavingId(churchId); setError(''); setNotice('');
    try {
      const { error: updateError } = await supabase.from('churches').update(patch).eq('id', churchId);
      if (updateError) throw updateError;

      // Subscriptions are the billing source of truth; mirror tier/status changes.
      const subscriptionPatch: Record<string, unknown> = {};
      if (patch.tier !== undefined) subscriptionPatch.tier = patch.tier;
      if (patch.status !== undefined) subscriptionPatch.status = patch.status;
      if (patch.billing_status !== undefined && patch.status === undefined) {
        subscriptionPatch.status = patch.billing_status === 'trial' ? 'trialing'
          : patch.billing_status === 'active' ? 'active'
          : patch.billing_status === 'cancelled' ? 'cancelled'
          : 'active';
      }
      if (Object.keys(subscriptionPatch).length) {
        const { error: subscriptionError } = await supabase
          .from('subscriptions').update(subscriptionPatch).eq('church_id', churchId);
        if (subscriptionError) throw subscriptionError;
      }

      await recordAudit(churchId, message, patch);
      setNotice(message);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The change could not be saved.');
    } finally {
      setSavingId(null);
    }
  };

  const updateDraft = (churchId: string, patch: Partial<Draft>) => {
    setDrafts(prev => ({ ...prev, [churchId]: { ...draftForSafe(prev[churchId]), ...patch } }));
  };

  const draftForSafe = (draft?: Draft): Draft => draft || { tier: 'basic', billingStatus: 'trial', fee: '0', billingDate: '', suspensionReason: '' };

  const saveBilling = (church: ChurchControl) => {
    const draft = draftForSafe(drafts[church.id]);
    return saveChurch(church.id, {
      tier: draft.tier,
      billing_status: draft.billingStatus,
      monthly_fee: Number(draft.fee) || 0,
      billing_period_end: draft.billingDate ? new Date(`${draft.billingDate}T23:59:59`).toISOString() : null,
    }, `Billing settings saved for ${church.name}.`);
  };

  const toggleRestriction = (church: ChurchControl, key: string, value: boolean) => {
    return saveChurch(church.id, { restrictions: { ...(church.restrictions || {}), [key]: value } }, `${church.name}: restriction updated.`);
  };

  const suspend = (church: ChurchControl) => {
    const reason = draftForSafe(drafts[church.id]).suspensionReason.trim();
    return saveChurch(church.id, {
      status: 'suspended',
      suspended_at: new Date().toISOString(),
      suspension_reason: reason || 'Suspended by platform administrator',
    }, `${church.name}: client access suspended.`);
  };

  const reactivate = (church: ChurchControl) => {
    return saveChurch(church.id, {
      status: 'active', suspended_at: null, suspension_reason: null,
    }, `${church.name}: client access restored.`);
  };

  const publishRelease = async () => {
    setSavingId('release'); setError(''); setNotice('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error: insertError } = await supabase.from('platform_releases').insert({
        version: version.trim(), title: releaseTitle.trim(), notes: releaseNotes.trim(),
        release_channel: releaseChannel, status: releaseStatus,
        published_at: releaseStatus === 'draft' ? null : new Date().toISOString(), created_by: user?.id || null,
      });
      if (insertError) throw insertError;
      await recordAudit(null, 'Platform release record saved', { version: version.trim(), title: releaseTitle.trim(), release_channel: releaseChannel, status: releaseStatus });
      setVersion(''); setReleaseTitle(''); setReleaseNotes(''); setNotice('Release record saved.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Release could not be saved.');
    } finally {
      setSavingId(null);
    }
  };

  if (loading) return <div className="flex items-center gap-3 p-6 text-slate-500"><LoaderCircle className="animate-spin" />Loading platform controls…</div>;

  const path = window.location.pathname;
  const section = path.includes('/billing') ? 'billing' : path.includes('/restrictions') ? 'restrictions' : path.includes('/suspensions') ? 'suspensions' : path.includes('/updates') ? 'updates' : path.includes('/activity') ? 'activity' : 'billing';
  const heading = section === 'billing' ? 'Billing & Plans' : section === 'restrictions' ? 'Feature Restrictions' : section === 'suspensions' ? 'Suspensions & Access' : section === 'activity' ? 'Audit & Activity' : 'Platform Updates';

  const emptyClients = <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">No client workspaces are available yet. Provision a client from Client Workspaces before using these controls.</div>;

  return <div className="space-y-7">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.18em] text-slate-400">Platform controls / all {churches.length} client workspaces</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-brand-primary">{heading}</h1>
        <p className="mt-2 text-sm text-slate-500">Manage this setting across every client from one place.</p>
      </div>
      <button onClick={() => void load()} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold"><RefreshCw size={16}/> Refresh</button>
    </div>
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
    {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={17}/>{notice}</div>}

    {section === 'billing' && <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-5">
      <div className="mb-6 flex items-center gap-3"><CreditCard className="text-brand-primary"/><div><h2 className="font-black">Subscription and billing</h2><p className="text-sm text-slate-500">Set the commercial plan and billing cycle for each client workspace.</p></div></div>
      {churches.length === 0 ? emptyClients : <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 text-[10px] uppercase tracking-widest text-slate-500">
            <tr><th className="py-3 pr-4">Client</th><th className="py-3 pr-4">Plan</th><th className="py-3 pr-4">Billing status</th><th className="py-3 pr-4">Monthly fee (KES)</th><th className="py-3 pr-4">Paid through</th><th className="py-3">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {churches.map(church => {
              const draft = draftForSafe(drafts[church.id]);
              return <tr key={church.id}>
                <td className="py-3 pr-4"><strong className="block">{church.name}</strong><span className="text-xs text-slate-500">Status: {church.status}</span></td>
                <td className="py-3 pr-4"><select value={draft.tier} onChange={e => updateDraft(church.id, { tier: e.target.value })} className="w-full rounded-lg border border-slate-200 p-2"><option value="basic">Basic</option><option value="pro">Pro</option><option value="enterprise">Enterprise</option></select></td>
                <td className="py-3 pr-4"><select value={draft.billingStatus} onChange={e => updateDraft(church.id, { billingStatus: e.target.value })} className="w-full rounded-lg border border-slate-200 p-2"><option value="trial">Trial</option><option value="active">Active / paid</option><option value="past_due">Past due</option><option value="grace_period">Grace period</option><option value="cancelled">Cancelled</option></select></td>
                <td className="py-3 pr-4"><input type="number" min="0" step="1" value={draft.fee} onChange={e => updateDraft(church.id, { fee: e.target.value })} className="w-28 rounded-lg border border-slate-200 p-2"/></td>
                <td className="py-3 pr-4"><input type="date" value={draft.billingDate} onChange={e => updateDraft(church.id, { billingDate: e.target.value })} className="rounded-lg border border-slate-200 p-2"/></td>
                <td className="py-3"><button disabled={savingId === church.id} onClick={() => void saveBilling(church)} className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-3 py-2 text-sm font-bold text-white disabled:opacity-50"><Save size={15}/>{savingId === church.id ? 'Saving…' : 'Save'}</button></td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>}
    </div>}

    {section === 'restrictions' && <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-5">
      <div className="mb-6 flex items-center gap-3"><SlidersHorizontal className="text-brand-primary"/><div><h2 className="font-black">Feature access restrictions</h2><p className="text-sm text-slate-500">Turn modules off per client. Changes are saved against each church record.</p></div></div>
      {churches.length === 0 ? emptyClients : <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 text-[10px] uppercase tracking-widest text-slate-500">
            <tr><th className="py-3 pr-4">Client</th>{RESTRICTIONS.map(item => <th key={item.key} className="py-3 pr-4" title={item.description}>{item.label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {churches.map(church => <tr key={church.id}>
              <td className="py-3 pr-4"><strong className="block">{church.name}</strong><span className="text-xs text-slate-500">Plan: {church.tier}</span></td>
              {RESTRICTIONS.map(item => {
                const enabled = church.restrictions?.[item.key] !== false;
                return <td key={item.key} className="py-3 pr-4">
                  <button
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`${item.label} for ${church.name}`}
                    disabled={savingId === church.id}
                    onClick={() => void toggleRestriction(church, item.key, !enabled)}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${enabled ? 'bg-emerald-600' : 'bg-slate-300'}`}
                  >
                    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? 'left-6' : 'left-1'}`}/>
                  </button>
                </td>;
              })}
            </tr>)}
          </tbody>
        </table>
      </div>}
      <p className="mt-5 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">These switches gate modules in the client interface. Treat them as operational controls, not a complete security boundary, until RLS and export/API paths are separately tested.</p>
    </div>}

    {section === 'suspensions' && <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-5">
      <div className="mb-6 flex items-center gap-3"><ShieldAlert className="text-rose-600"/><div><h2 className="font-black">Suspend or restore client access</h2><p className="text-sm text-slate-500">Use for non-payment, security concerns or a requested service pause.</p></div></div>
      {churches.length === 0 ? emptyClients : <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 text-[10px] uppercase tracking-widest text-slate-500">
            <tr><th className="py-3 pr-4">Client</th><th className="py-3 pr-4">Status</th><th className="py-3 pr-4">Reason / suspension details</th><th className="py-3">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {churches.map(church => {
              const suspended = church.status === 'suspended';
              return <tr key={church.id}>
                <td className="py-3 pr-4"><strong className="block">{church.name}</strong><span className="text-xs text-slate-500">Plan: {church.tier}</span></td>
                <td className="py-3 pr-4"><span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${suspended ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}><span className={`h-2 w-2 rounded-full ${suspended ? 'bg-rose-500' : 'bg-emerald-500'}`}/>{suspended ? 'Suspended' : church.status}</span></td>
                <td className="py-3 pr-4">
                  {suspended ? <div><p className="text-sm text-rose-700">{church.suspension_reason || 'No reason recorded.'}</p>{church.suspended_at && <p className="text-xs text-slate-500">Since {new Date(church.suspended_at).toLocaleString()}</p>}</div>
                    : <input value={draftForSafe(drafts[church.id]).suspensionReason} onChange={e => updateDraft(church.id, { suspensionReason: e.target.value })} placeholder="e.g. Subscription overdue after grace period" className="w-full rounded-lg border border-slate-200 p-2"/>}
                </td>
                <td className="py-3">
                  <button
                    disabled={savingId === church.id}
                    onClick={() => void (suspended ? reactivate(church) : suspend(church))}
                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-white disabled:opacity-50 ${suspended ? 'bg-emerald-700' : 'bg-rose-700'}`}
                  >
                    {suspended ? <CheckCircle2 size={15}/> : <Ban size={15}/>}
                    {savingId === church.id ? 'Saving…' : suspended ? 'Restore' : 'Suspend'}
                  </button>
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>}
      <p className="mt-5 text-xs leading-5 text-slate-500">Suspension must be enforced by app and database policies, not only by hiding navigation. Platform owners retain access to restore service.</p>
    </div>}

    {section === 'activity' && <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-5"><h2 className="font-black">Recent platform activity</h2><p className="mt-1 text-sm text-slate-500">Latest audited changes across all client workspaces.</p></div>
      {activity.length === 0 ? <p className="p-6 text-sm text-slate-500">No audit events found yet.</p> : activity.map(item => <div key={item.id} className="flex flex-col gap-2 border-b border-slate-100 p-5 last:border-0 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2"><strong className="text-sm">{item.action}</strong><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase">{item.severity}</span></div>
          <p className="mt-1 text-xs text-slate-500">{item.user_name} · {item.module}{item.church_id ? ` · ${churches.find(church => church.id === item.church_id)?.name || item.church_id}` : ' · platform'}</p>
          {item.metadata && <pre className="mt-2 whitespace-pre-wrap break-words text-xs text-slate-400">{JSON.stringify(item.metadata, null, 2)}</pre>}
        </div>
        <time className="shrink-0 text-xs text-slate-400">{item.timestamp ? new Date(item.timestamp).toLocaleString() : ''}</time>
      </div>)}
    </div>}

    {section === 'updates' && <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-5">
        <div className="mb-6 flex items-center gap-3"><UploadCloud className="text-brand-primary"/><div><h2 className="font-black">Release management</h2><p className="text-sm text-slate-500">Record release notes and mark stable releases as published or required. This does not deploy code; deployments remain managed through GitHub and Vercel.</p></div></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2 text-sm font-semibold">Version<input value={version} onChange={e=>setVersion(e.target.value)} placeholder="e.g. 1.4.0" className="w-full rounded-lg border border-slate-200 p-3"/></label>
          <label className="space-y-2 text-sm font-semibold">Release title<input value={releaseTitle} onChange={e=>setReleaseTitle(e.target.value)} placeholder="Release title" className="w-full rounded-lg border border-slate-200 p-3"/></label>
          <label className="space-y-2 text-sm font-semibold">Channel<select value={releaseChannel} onChange={e=>setReleaseChannel(e.target.value)} className="w-full rounded-lg border border-slate-200 p-3"><option value="stable">Stable</option><option value="beta">Beta</option></select></label>
          <label className="space-y-2 text-sm font-semibold">Release state<select value={releaseStatus} onChange={e=>setReleaseStatus(e.target.value)} className="w-full rounded-lg border border-slate-200 p-3"><option value="draft">Draft</option><option value="published">Published</option><option value="required">Required update</option></select></label>
          <label className="space-y-2 text-sm font-semibold sm:col-span-2">Release notes<textarea value={releaseNotes} onChange={e=>setReleaseNotes(e.target.value)} rows={3} placeholder="Fixes, improvements and compatibility notes" className="w-full rounded-lg border border-slate-200 p-3"/></label>
        </div>
        <button disabled={savingId === 'release' || !version.trim() || !releaseTitle.trim()} onClick={() => void publishRelease()} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-primary px-5 py-3 text-sm font-bold text-white disabled:opacity-50"><Save size={16}/> Save release</button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 p-5"><h2 className="font-black">Release history</h2></div>{releases.length===0 ? <p className="p-6 text-sm text-slate-500">No releases recorded yet.</p> : releases.map(r=><div key={r.id} className="flex flex-col gap-3 border-b border-slate-100 p-5 last:border-0 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><strong>{r.version} · {r.title}</strong><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase">{r.status}</span><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase">{r.release_channel}</span></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">{r.notes || 'No notes supplied.'}</p></div><time className="shrink-0 text-xs text-slate-400">{new Date(r.created_at).toLocaleDateString()}</time></div>)}</div>
    </div>}
  </div>;
};

export default PlatformControls;
