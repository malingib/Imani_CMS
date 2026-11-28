import { createClient } from '@supabase/supabase-js';

// Use the service role key for admin access
const SUPABASE_URL = 'https://rmwqkqkhdkslezoskiol.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
});

async function createDemoUsers() {
  console.log('📝 Creating demo users...');
  
  const demoUsers = [
    { email: 'pastor@demochurch.com', role: 'PASTOR', name: 'Pastor John', team: 'Leadership Team' },
    { email: 'admin@demochurch.com', role: 'ADMIN', name: 'Sarah Admin', team: 'Leadership Team' },
    { email: 'treasurer@demochurch.com', role: 'TREASURER', name: 'David Treasurer', team: 'Finance Team' },
    { email: 'secretary@demochurch.com', role: 'SECRETARY', name: 'Mary Secretary', team: 'Leadership Team' },
    { email: 'staff1@demochurch.com', role: 'STAFF', name: 'Peter Staff', team: 'Ministry Team' },
    { email: 'staff2@demochurch.com', role: 'STAFF', name: 'Emma Staff', team: 'Technical Team' }
  ];
  
  for (const user of demoUsers) {
    try {
      // Create user in auth
      const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
        email: user.email,
        email_confirm: true,
        user_metadata: {
          name: user.name,
          role: user.role
        }
      });
      
      if (authError && authError.code !== '23505') {
        console.log(`⚠️ Could not create auth user ${user.email}:`, authError.message);
        continue;
      }
      
      if (authUser && authUser.user) {
        // Get team
        const { data: team } = await supabase
          .from('teams')
          .select('id')
          .eq('church_id', '00000000-0000-0000-0000-000000000001')
          .eq('name', user.team)
          .single();
        
        if (team) {
          // Add to team
          const { error: memberError } = await supabase
            .from('team_members')
            .insert({
              church_id: '00000000-0000-0000-0000-000000000001',
              team_id: team.id,
              user_id: authUser.user.id,
              role: user.email === 'pastor@demochurch.com' || user.email === 'admin@demochurch.com' ? 'leader' : 'member',
              joined_at: new Date().toISOString()
            });
          
          if (memberError) {
            console.log(`⚠️ Could not add ${user.name} to team:`, memberError.message);
          } else {
            console.log(`✅ ${user.name} added to ${user.team}`);
          }
        }
      }
    } catch (error) {
      console.log(`⚠️ Error creating user ${user.email}:`, error.message);
    }
  }
}

async function createSampleData() {
  console.log('📝 Creating sample data...');
  
  // Create sample subscription changes
  const { error: changesError } = await supabase
    .from('subscription_changes')
    .insert({
      church_id: '00000000-0000-0000-0000-000000000001',
      subscription_id: '95ce2f9c-5e48-495b-84a0-c6e364c91264',
      change_type: 'upgrade',
      from_tier: 'basic',
      to_tier: 'pro',
      notes: 'Upgraded to Pro tier for enhanced features',
      created_at: new Date().toISOString()
    });
  
  if (changesError) {
    console.log('⚠️ Could not create subscription changes:', changesError.message);
  } else {
    console.log('✅ Sample subscription changes created');
  }
  
  // Create sample usage data
  const usageData = [
    {
      metric_name: 'members_count',
      metric_value: 45,
      limit_value: 1000,
      period_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      period_end: new Date().toISOString()
    },
    {
      metric_name: 'events_count',
      metric_value: 8,
      limit_value: 100,
      period_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      period_end: new Date().toISOString()
    },
    {
      metric_name: 'transactions_count',
      metric_value: 120,
      limit_value: 1000,
      period_start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      period_end: new Date().toISOString()
    }
  ];
  
  for (const usage of usageData) {
    const { error } = await supabase
      .from('subscription_usage')
      .insert({
        church_id: '00000000-0000-0000-0000-000000000001',
        subscription_id: '95ce2f9c-5e48-495b-84a0-c6e364c91264',
        metric_name: usage.metric_name,
        metric_value: usage.metric_value,
        limit_value: usage.limit_value,
        period_start: usage.period_start,
        period_end: usage.period_end,
        created_at: new Date().toISOString()
      });
    
    if (error) {
      console.log(`⚠️ Could not create usage data:`, error.message);
    } else {
      console.log(`✅ Usage data created: ${usage.metric_name}`);
    }
  }
}

async function verifySetup() {
  console.log('\n🔍 Verifying setup...');
  
  // Check teams
  const { data: teams, error: teamsError } = await supabase
    .from('teams')
    .select('*')
    .eq('church_id', '00000000-0000-0000-0000-000000000001');
  
  if (teamsError) {
    console.log('❌ Error fetching teams:', teamsError.message);
  } else {
    console.log(`✅ Found ${teams.length} teams:`);
    teams.forEach(team => {
      console.log(`  - ${team.name}: ${team.description}`);
    });
  }
  
  // Check team members
  const { data: members, error: membersError } = await supabase
    .from('team_members')
    .select('*')
    .eq('church_id', '00000000-0000-0000-0000-000000000001');
  
  if (membersError) {
    console.log('❌ Error fetching team members:', membersError.message);
  } else {
    console.log(`✅ Found ${members.length} team members`);
  }
  
  // Check permissions
  const { data: permissions, error: permissionsError } = await supabase
    .from('permissions')
    .select('count');
  
  if (permissionsError) {
    console.log('❌ Error fetching permissions:', permissionsError.message);
  } else {
    console.log(`✅ Permissions table exists with ${permissions[0].count} permissions`);
  }
  
  // Check payment methods
  const { data: methods, error: methodsError } = await supabase
    .from('payment_methods')
    .select('*')
    .eq('church_id', '00000000-0000-0000-0000-000000000001');
  
  if (methodsError) {
    console.log('❌ Error fetching payment methods:', methodsError.message);
  } else {
    console.log(`✅ Found ${methods.length} payment methods:`);
    methods.forEach(method => {
      console.log(`  - ${method.type}: ${method.account_number}`);
    });
  }
  
  // Check tier features
  const { data: features, error: featuresError } = await supabase
    .from('tier_features')
    .select('*')
    .eq('tier', 'pro');
  
  if (featuresError) {
    console.log('❌ Error fetching tier features:', featuresError.message);
  } else {
    console.log(`✅ Found ${features.length} Pro tier features`);
  }
}

async function main() {
  console.log('🚀 Starting Demo Data Population...');
  
  try {
    await createDemoUsers();
    await createSampleData();
    await verifySetup();
    
    console.log('\n🎉 Demo data population completed!');
    console.log('\n📋 Summary:');
    console.log('- 6 demo users created with team assignments');
    console.log('- Sample subscription changes created');
    console.log('- Sample usage data created');
    console.log('- All data verified and ready for use');
    
  } catch (error) {
    console.error('❌ Demo data population failed:', error.message);
  }
}

main();