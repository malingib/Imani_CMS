# Imani CMS authentication and security baseline

This document describes the invitation-based staff onboarding flow and the Supabase project settings that must be verified before production rollout.

## Account creation model

- There is no public staff self-registration or member portal.
- Public church onboarding requests are review requests only; they do not create Auth users or grant roles.
- Staff accounts are created only from an invitation issued by an authenticated platform owner or active church ADMIN.
- Invitations are limited to ADMIN, PASTOR, TREASURER, SECRETARY and STAFF. SUPER_ADMIN cannot be assigned through a church invitation.
- The invitation link is single-use, expires after seven days, and is reserved atomically while being accepted.
- Existing Auth accounts are never overwritten or have their password/role metadata changed by invitation acceptance. The invitee must contact an administrator to arrange access.
- Invitation bearer tokens and claim-lock fields are not selectable by browser-authenticated clients. Invitation create, resend and cancel operations run through the authorised Edge Function.

## Application-enforced controls

| Control | Enforcement |
| --- | --- |
| Invitation password | 12–128 characters; lowercase, uppercase, number and symbol required, checked in browser and Edge Function |
| Invitation claim rate limit | 5 attempts per token and 10 per source IP per 15-minute window |
| Claim concurrency | Database row update reserves a valid invitation for one claim request; stale reservations can be recovered after 10 minutes |
| Password reset rate limit | 5 requests per email and 20 per source IP per 15-minute window |
| Password reset privacy | Same success response whether or not the address belongs to an account |
| Login errors | Invalid email/password responses are standardised to avoid account enumeration |
| Role authority | Server-controlled `app_metadata` and active membership; never trust browser-editable `user_metadata` |
| Workspace isolation | Supabase RLS and membership-aware authorization policies |
| Session revocation | Membership role/status administration revokes affected refresh sessions |

## Supabase project configuration checklist

These settings live in the Supabase project and are not switched on by application code. Verify them in the Authentication settings before release:

- [ ] Enable leaked-password protection.
- [ ] Configure the minimum password length to 12 and align complexity policy with the invitation flow.
- [ ] Enable and require MFA for platform-owner accounts; decide the church ADMIN policy before requiring it for all staff.
- [ ] Set explicit access-token/session lifetimes and refresh-token reuse protection appropriate to the operational risk.
- [ ] Restrict Site URL and redirect URLs to the production and approved preview domains.
- [ ] Configure production SMTP/email delivery and verify sender-domain authentication.
- [ ] Set Auth provider rate limits and CAPTCHA/bot protection where supported.
- [ ] Disable any public sign-up setting if it is not required by the approved church-onboarding request workflow.

## Edge Function secrets

Verify these secrets are configured in the Supabase project; never place service credentials in Vite environment variables or browser bundles:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY`
- `EMAIL_FROM`
- `APP_URL`

## Deployment order

1. Review and apply `20261201120000_harden_invitation_claims.sql`.
2. Deploy the updated `send-invitation` and `invite-claim` Edge Functions.
3. Confirm Resend delivery and the production `APP_URL`.
4. Test new invitation, expired invitation, reused invitation, concurrent claim, duplicate existing email, rate-limited attempts, cancellation and resend.
5. Verify RLS and column grants using an authenticated non-admin, an active church ADMIN and the platform owner.
6. Complete the Supabase project configuration checklist above before enabling production onboarding.

Do not mark MFA, leaked-password protection, SMTP, CAPTCHA, or project-level session policy as enabled until each setting has been verified in the target Supabase project.
