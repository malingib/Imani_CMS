-- Enhanced Team and Role Management
-- Adds team/department structure, granular permissions and custom roles.
-- Adapted to the deployed schema: roles are text values in app_metadata /
-- church_memberships, there is no public.user_roles table.

-- ---------------------------------------------------------------------------
-- Teams
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (church_id, name)
);

CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
  joined_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (church_id, team_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  condition JSONB,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (role, permission_id)
);

CREATE TABLE IF NOT EXISTS public.custom_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  base_role TEXT NOT NULL,
  is_system_role BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (church_id, name)
);

CREATE TABLE IF NOT EXISTS public.custom_role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  custom_role_id UUID NOT NULL REFERENCES public.custom_roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (custom_role_id, permission_id)
);

-- ---------------------------------------------------------------------------
-- Row level security and API grants
-- ---------------------------------------------------------------------------
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_role_permissions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.teams, public.team_members, public.permissions, public.role_permissions, public.custom_roles, public.custom_role_permissions FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.teams, public.team_members, public.permissions, public.role_permissions, public.custom_roles, public.custom_role_permissions TO authenticated;

DROP POLICY IF EXISTS teams_tenant_access ON public.teams;
DROP POLICY IF EXISTS teams_tenant_read ON public.teams;
DROP POLICY IF EXISTS teams_tenant_insert ON public.teams;
DROP POLICY IF EXISTS teams_tenant_update ON public.teams;
DROP POLICY IF EXISTS teams_tenant_delete ON public.teams;
CREATE POLICY teams_tenant_read ON public.teams FOR SELECT TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR', 'TREASURER', 'SECRETARY', 'STAFF']));
CREATE POLICY teams_tenant_insert ON public.teams FOR INSERT TO authenticated
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));
CREATE POLICY teams_tenant_update ON public.teams FOR UPDATE TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']))
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));
CREATE POLICY teams_tenant_delete ON public.teams FOR DELETE TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));

DROP POLICY IF EXISTS team_members_tenant_access ON public.team_members;
DROP POLICY IF EXISTS team_members_tenant_read ON public.team_members;
DROP POLICY IF EXISTS team_members_tenant_insert ON public.team_members;
DROP POLICY IF EXISTS team_members_tenant_update ON public.team_members;
DROP POLICY IF EXISTS team_members_tenant_delete ON public.team_members;
CREATE POLICY team_members_tenant_read ON public.team_members FOR SELECT TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR', 'TREASURER', 'SECRETARY', 'STAFF']));
CREATE POLICY team_members_tenant_insert ON public.team_members FOR INSERT TO authenticated
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));
CREATE POLICY team_members_tenant_update ON public.team_members FOR UPDATE TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']))
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));
CREATE POLICY team_members_tenant_delete ON public.team_members FOR DELETE TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));

DROP POLICY IF EXISTS permissions_public_read ON public.permissions;
DROP POLICY IF EXISTS permissions_super_admin_write ON public.permissions;
DROP POLICY IF EXISTS permissions_super_admin_insert ON public.permissions;
DROP POLICY IF EXISTS permissions_super_admin_update ON public.permissions;
DROP POLICY IF EXISTS permissions_super_admin_delete ON public.permissions;
CREATE POLICY permissions_public_read ON public.permissions FOR SELECT TO authenticated USING (true);
CREATE POLICY permissions_super_admin_insert ON public.permissions FOR INSERT TO authenticated
  WITH CHECK (public.app_role() = 'SUPER_ADMIN');
CREATE POLICY permissions_super_admin_update ON public.permissions FOR UPDATE TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN')
  WITH CHECK (public.app_role() = 'SUPER_ADMIN');
CREATE POLICY permissions_super_admin_delete ON public.permissions FOR DELETE TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN');

DROP POLICY IF EXISTS role_permissions_tenant_access ON public.role_permissions;
DROP POLICY IF EXISTS role_permissions_read ON public.role_permissions;
DROP POLICY IF EXISTS role_permissions_insert ON public.role_permissions;
DROP POLICY IF EXISTS role_permissions_update ON public.role_permissions;
DROP POLICY IF EXISTS role_permissions_delete ON public.role_permissions;
CREATE POLICY role_permissions_read ON public.role_permissions FOR SELECT TO authenticated USING (true);
CREATE POLICY role_permissions_insert ON public.role_permissions FOR INSERT TO authenticated
  WITH CHECK (public.app_role() = 'SUPER_ADMIN');
CREATE POLICY role_permissions_update ON public.role_permissions FOR UPDATE TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN')
  WITH CHECK (public.app_role() = 'SUPER_ADMIN');
CREATE POLICY role_permissions_delete ON public.role_permissions FOR DELETE TO authenticated
  USING (public.app_role() = 'SUPER_ADMIN');

DROP POLICY IF EXISTS custom_roles_tenant_access ON public.custom_roles;
CREATE POLICY custom_roles_tenant_access ON public.custom_roles FOR ALL TO authenticated
  USING (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']))
  WITH CHECK (public.has_church_role(church_id, ARRAY['ADMIN', 'PASTOR']));

DROP POLICY IF EXISTS custom_role_permissions_tenant_access ON public.custom_role_permissions;
CREATE POLICY custom_role_permissions_tenant_access ON public.custom_role_permissions FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.custom_roles cr
    WHERE cr.id = custom_role_permissions.custom_role_id
      AND public.has_church_role(cr.church_id, ARRAY['ADMIN', 'PASTOR'])
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.custom_roles cr
    WHERE cr.id = custom_role_permissions.custom_role_id
      AND public.has_church_role(cr.church_id, ARRAY['ADMIN', 'PASTOR'])
  ));

-- ---------------------------------------------------------------------------
-- Default permissions
-- ---------------------------------------------------------------------------
INSERT INTO public.permissions (name, description, module, action, resource_type) VALUES
  ('members.read', 'View members list', 'MEMBERS', 'read', 'member'),
  ('members.create', 'Create new members', 'MEMBERS', 'create', 'member'),
  ('members.update', 'Update member information', 'MEMBERS', 'update', 'member'),
  ('members.delete', 'Delete members', 'MEMBERS', 'delete', 'member'),
  ('finance.read', 'View financial reports', 'FINANCE', 'read', 'transaction'),
  ('finance.create', 'Create transactions', 'FINANCE', 'create', 'transaction'),
  ('finance.update', 'Update transactions', 'FINANCE', 'update', 'transaction'),
  ('finance.delete', 'Delete transactions', 'FINANCE', 'delete', 'transaction'),
  ('events.read', 'View events', 'EVENTS', 'read', 'event'),
  ('events.create', 'Create events', 'EVENTS', 'create', 'event'),
  ('events.update', 'Update events', 'EVENTS', 'update', 'event'),
  ('events.delete', 'Delete events', 'EVENTS', 'delete', 'event'),
  ('groups.read', 'View groups', 'GROUPS', 'read', 'group'),
  ('groups.create', 'Create groups', 'GROUPS', 'create', 'group'),
  ('groups.update', 'Update groups', 'GROUPS', 'update', 'group'),
  ('groups.delete', 'Delete groups', 'GROUPS', 'delete', 'group'),
  ('communication.send', 'Send communications', 'COMMUNICATION', 'send', 'communication'),
  ('settings.read', 'View settings', 'SETTINGS', 'read', 'setting'),
  ('settings.update', 'Update settings', 'SETTINGS', 'update', 'setting'),
  ('billing.read', 'View billing information', 'BILLING', 'read', 'subscription'),
  ('billing.update', 'Update billing information', 'BILLING', 'update', 'subscription'),
  ('admin.users', 'Manage users', 'ADMIN', 'manage', 'user'),
  ('admin.teams', 'Manage teams', 'ADMIN', 'manage', 'team')
ON CONFLICT (name) DO NOTHING;

-- Base role permissions
INSERT INTO public.role_permissions (role, permission_id)
SELECT 'SUPER_ADMIN', p.id FROM public.permissions p
ON CONFLICT (role, permission_id) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'ADMIN', p.id FROM public.permissions p
WHERE p.name NOT LIKE 'admin.%'
ON CONFLICT (role, permission_id) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'ADMIN', p.id FROM public.permissions p
WHERE p.name = 'admin.users'
ON CONFLICT (role, permission_id) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'PASTOR', p.id FROM public.permissions p
WHERE p.module IN ('MEMBERS', 'EVENTS', 'GROUPS', 'COMMUNICATION', 'SETTINGS', 'REPORTS')
  AND p.action IN ('read', 'create', 'update')
ON CONFLICT (role, permission_id) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'TREASURER', p.id FROM public.permissions p
WHERE p.module = 'FINANCE' AND p.action IN ('read', 'create', 'update')
ON CONFLICT (role, permission_id) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'SECRETARY', p.id FROM public.permissions p
WHERE p.module IN ('MEMBERS', 'EVENTS', 'GROUPS') AND p.action IN ('read', 'create', 'update')
ON CONFLICT (role, permission_id) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'STAFF', p.id FROM public.permissions p
WHERE p.module IN ('MEMBERS', 'EVENTS') AND p.action = 'read'
ON CONFLICT (role, permission_id) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id)
SELECT 'MEMBER', p.id FROM public.permissions p
WHERE p.module = 'MEMBERS' AND p.action = 'read'
ON CONFLICT (role, permission_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS teams_church_idx ON public.teams(church_id, created_at);
CREATE INDEX IF NOT EXISTS team_members_church_idx ON public.team_members(church_id, team_id);
CREATE INDEX IF NOT EXISTS team_members_user_idx ON public.team_members(user_id);
CREATE INDEX IF NOT EXISTS role_permissions_role_idx ON public.role_permissions(role);
