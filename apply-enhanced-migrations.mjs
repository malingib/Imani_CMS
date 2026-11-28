import { createClient } from '@supabase/supabase-js';

// Use the service role key for admin access
const SUPABASE_URL = 'https://rmwqkqkhdkslezoskiol.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
});

async function applyEnhancedMigrations() {
  try {
    console.log('🚀 Applying Enhanced Migrations...');
    
    // 1. Create teams table
    console.log('\n📝 Creating teams table...');
    const { error: teamsError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE TABLE IF NOT EXISTS public.teams (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          description TEXT,
          color TEXT DEFAULT '#6366f1',
          created_at TIMESTAMPTZ DEFAULT now(),
          updated_at TIMESTAMPTZ DEFAULT now()
        );
      `
    });
    
    if (teamsError) {
      console.log('⚠️ Teams table may already exist or error:', teamsError.message);
    } else {
      console.log('✅ Teams table created');
    }
    
    // 2. Create team_members table
    console.log('\n📝 Creating team_members table...');
    const { error: membersError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE TABLE IF NOT EXISTS public.team_members (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          church_id UUID NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
          team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
          user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
          role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
          joined_at TIMESTAMPTZ DEFAULT now(),
          UNIQUE(church_id, team_id, user_id)
        );
      `
    });
    
    if (membersError) {
      console.log('⚠️ Team members table may already exist or error:', membersError.message);
    } else {
      console.log('✅ Team members table created');
    }
    
    // 3. Create permissions table
    console.log('\n📝 Creating permissions table...');
    const { error: permissionsError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE TABLE IF NOT EXISTS public.permissions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name TEXT NOT NULL UNIQUE,
          description TEXT,
          module TEXT NOT NULL,
          action TEXT NOT NULL,
          resource_type TEXT,
          created_at TIMESTAMPTZ DEFAULT now()
        );
      `
    });
    
    if (permissionsError) {
      console.log('⚠️ Permissions table may already exist or error:', permissionsError.message);
    } else {
      console.log('✅ Permissions table created');
    }
    
    // 4. Insert default permissions
    console.log('\n📝 Inserting default permissions...');
    const permissions = [
      { name: 'members.read', description: 'View members list', module: 'MEMBERS', action: 'read', resource_type: 'member' },
      { name: 'members.create', description: 'Create new members', module: 'MEMBERS', action: 'create', resource_type: 'member' },
      { name: 'members.update', description: 'Update member information', module: 'MEMBERS', action: 'update', resource_type: 'member' },
      { name: 'members.delete', description: 'Delete members', module: 'MEMBERS', action: 'delete', resource_type: 'member' },
      { name: 'finance.read', description: 'View financial reports', module: 'FINANCE', action: 'read', resource_type: 'transaction' },
      { name: 'finance.create', description: 'Create transactions', module: 'FINANCE', action: 'create', resource_type: 'transaction' },
      { name: 'finance.update', description: 'Update transactions', module: 'FINANCE', action: 'update', resource_type: 'transaction' },
      { name: 'finance.delete', description: 'Delete transactions', module: 'FINANCE', action: 'delete', resource_type: 'transaction' },
      { name: 'events.read', description: 'View events', module: 'EVENTS', action: 'read', resource_type: 'event' },
      { name: 'events.create', description: 'Create events', module: 'EVENTS', action: 'create', resource_type: 'event' },
      { name: 'events.update', description: 'Update events', module: 'EVENTS', action: 'update', resource_type: 'event' },
      { name: 'events.delete', description: 'Delete events', module: 'EVENTS', action: 'delete', resource_type: 'event' },
      { name: 'groups.read', description: 'View groups', module: 'GROUPS', action: 'read', resource_type: 'group' },
      { name: 'groups.create', description: 'Create groups', module: 'GROUPS', action: 'create', resource_type: 'group' },
      { name: 'groups.update', description: 'Update groups', module: 'GROUPS', action: 'update', resource_type: 'group' },
      { name: 'groups.delete', description: 'Delete groups', module: 'GROUPS', action: 'delete', resource_type: 'group' },
      { name: 'communication.send', description: 'Send communications', module: 'COMMUNICATION', action: 'send', resource_type: 'communication' },
      { name: 'settings.read', description: 'View settings', module: 'SETTINGS', action: 'read', resource_type: 'setting' },
      { name: 'settings.update', description: 'Update settings', module: 'SETTINGS', action: 'update', resource_type: 'setting' },
      { name: 'billing.read', description: 'View billing information', module: 'BILLING', action: 'read', resource_type: 'subscription' },
      { name: 'billing.update', description: 'Update billing information', module: 'BILLING', action: 'update', resource_type: 'subscription' }
    ];
    
    for (const permission of permissions) {
      const { error: permError } = await supabase
        .from('permissions')
        .insert(permission);
      
      if (permError) {
        // Ignore duplicate key errors
        if (permError.code !== '23505') {
          console.log(`⚠️ Could not insert permission ${permission.name}:`, permError.message);
        }
      }
    }
    
    console.log('✅ Default permissions inserted');
    
    // 5. Create sample teams
    console.log('\n📝 Creating sample teams...');
    const teams = [
      { name: 'Leadership Team', description: 'Church leadership and pastoral staff', color: '#6366f1' },
      { name: 'Finance Team', description: 'Church financial management and accounting', color: '#10b981' },
      { name: 'Ministry Team', description: 'Ministry and outreach coordinators', color: '#f59e0b' },
      { name: 'Technical Team', description: 'IT and technical support', color: '#8b5cf6' }
    ];
    
    for (const team of teams) {
      const { error: teamError } = await supabase
        .from('teams')
        .insert({
          church_id: '00000000-0000-0000-0000-000000000001',
          name: team.name,
          description: team.description,
          color: team.color,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      
      if (teamError) {
        console.log(`⚠️ Could not create team ${team.name}:`, teamError.message);
      } else {
        console.log(`✅ Team ${team.name} created`);
      }
    }
    
    console.log('\n🎉 Enhanced migrations completed!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    throw error;
  }
}

async function main() {
  console.log('🚀 Starting Enhanced Migration Process...');
  await applyEnhancedMigrations();
}

main();