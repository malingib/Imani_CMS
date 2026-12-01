import React from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  MailCheck,
  RefreshCw,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';

interface SecurityOverviewProps {
  onBack: () => void;
}

const controls = [
  {
    icon: Fingerprint,
    title: 'Invitation-only staff access',
    description: 'Staff accounts are created from authorised, single-use invitations. Public church onboarding requests do not create user accounts or grant administrative access.',
  },
  {
    icon: LockKeyhole,
    title: 'Server-controlled permissions',
    description: 'Roles are checked using trusted server-side identity data and active church memberships. Browser-editable profile metadata is not an authority for permissions.',
  },
  {
    icon: ShieldCheck,
    title: 'Church data isolation',
    description: 'Database row-level security and membership-aware policies scope administrative data to the authorised church workspace.',
  },
  {
    icon: RefreshCw,
    title: 'Account and session controls',
    description: 'Password recovery is rate-limited and uses non-enumerating responses. Membership suspension and role changes revoke affected sessions.',
  },
  {
    icon: MailCheck,
    title: 'Protected invitation lifecycle',
    description: 'Invitation creation, renewal and cancellation are handled server-side. Claim attempts are rate-limited and invitation acceptance is reserved atomically to prevent concurrent use.',
  },
  {
    icon: Users,
    title: 'Administrative accountability',
    description: 'Membership and administrative data changes are recorded in the audit trail. Platform-owner privileges are separate from church staff roles.',
  },
];

const SecurityOverview: React.FC<SecurityOverviewProps> = ({ onBack }) => {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold text-slate-600 transition-colors hover:text-[#173b3a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173b3a]"
      >
        <ArrowLeft size={18} aria-hidden="true" /> Back to workspace
      </button>

      <header className="max-w-3xl space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#d6e5df] bg-[#edf5f1] px-3 py-1.5 text-xs font-semibold text-[#245b4b]">
          <Shield size={15} aria-hidden="true" /> Security and access
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Protecting your church workspace</h1>
        <p className="text-base leading-7 text-slate-600">
          Imani uses layered identity, permission and database controls. Access is granted to authorised staff—not through public account registration.
        </p>
      </header>

      <section aria-labelledby="security-controls-heading" className="space-y-4">
        <div>
          <h2 id="security-controls-heading" className="text-lg font-semibold text-slate-950">Access and data protection</h2>
          <p className="mt-1 text-sm text-slate-500">Controls enforced by the application and its Supabase backend.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {controls.map(({ icon: Icon, title, description }) => (
            <article key={title} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[#edf5f1] text-[#245b4b]">
                <Icon size={20} aria-hidden="true" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 sm:p-6" aria-labelledby="security-setup-heading">
        <div className="flex items-start gap-3">
          <KeyRound size={20} className="mt-0.5 shrink-0 text-amber-800" aria-hidden="true" />
          <div>
            <h2 id="security-setup-heading" className="text-sm font-semibold text-amber-950">Project-level security configuration</h2>
            <p className="mt-2 text-sm leading-6 text-amber-900">
              Multi-factor authentication, leaked-password protection, email deliverability, allowed redirect URLs and authentication session limits must also be configured and verified in the Supabase project. This page does not claim those external settings are enabled automatically.
            </p>
          </div>
        </div>
      </section>

      <footer className="flex items-start gap-2 border-t border-slate-200 pt-5 text-xs leading-5 text-slate-500">
        <BadgeCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>Security controls are enforced at the server and database boundaries. A hidden button or frontend-only permission check is never treated as an access-control boundary.</p>
      </footer>
    </main>
  );
};

export default SecurityOverview;
