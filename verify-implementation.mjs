import { createClient } from '@supabase/supabase-js';

// Use the service role key for admin access
const SUPABASE_URL = 'https://rmwqkqkhdkslezoskiol.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
});

async function verifyImplementation() {
  console.log('🔍 Verifying Enhanced Implementation...');
  
  const results = {
    tables: {},
    data: {},
    users: {}
  };
  
  // Check tables
  const tables = [
    'teams',
    'team_members',
    'permissions',
    'subscription_events',
    'payment_methods',
    'tier_features',
    'subscription_changes',
    'subscription_usage'
  ];
  
  console.log('\n📋 Table Verification:');
  for (const table of tables) {
    try {
      const { data, error } = await supabase.from(table).select('count').limit(1);
      if (error) {
        results.tables[table] = { status: '❌', error: error.message };
        console.log(`❌ Table ${table}: ${error.message}`);
      } else {
        results.tables[table] = { status: '✅', count: data[0].count };
        console.log(`✅ Table ${table}: Exists`);
      }
    } catch (err) {
      results.tables[table] = { status: '❌', error: err.message };
      console.log(`❌ Table ${table}: ${err.message}`);
    }
  }
  
  // Check demo church
  console.log('\n📋 Demo Church Verification:');
  try {
    const { data: church, error } = await supabase
      .from('churches')
      .select('id, name, status, tier, billing_plan')
      .eq('id', '00000000-0000-0000-0000-000000000001')
      .single();
    
    if (error) {
      console.log('❌ Demo church not found');
    } else {
      console.log(`✅ Demo church: ${church.name} (${church.status}, ${church.tier}, ${church.billing_plan})`);
      results.data.church = church;
    }
  } catch (err) {
    console.log(`❌ Demo church error: ${err.message}`);
  }
  
  // Check teams
  console.log('\n📋 Teams Verification:');
  try {
    const { data: teams, error } = await supabase
      .from('teams')
      .select('name, description, color')
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (error) {
      console.log('❌ Teams not accessible');
    } else {
      console.log(`✅ Found ${teams.length} teams:`);
      teams.forEach(team => {
        console.log(`  - ${team.name}: ${team.description}`);
      });
      results.data.teams = teams;
    }
  } catch (err) {
    console.log(`❌ Teams error: ${err.message}`);
  }
  
  // Check team members
  console.log('\n📋 Team Members Verification:');
  try {
    const { data: members, error } = await supabase
      .from('team_members')
      .select(`
        *,
        user:auth_users!team_members_user_id_fkey (
          email,
          user_metadata->>name as name
        )
      `)
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (error) {
      console.log('❌ Team members not accessible');
    } else {
      console.log(`✅ Found ${members.length} team members:`);
      members.forEach(member => {
        console.log(`  - ${member.user?.name || member.user?.email}: ${member.role} in ${member.team_id}`);
      });
      results.data.members = members;
    }
  } catch (err) {
    console.log(`❌ Team members error: ${err.message}`);
  }
  
  // Check permissions
  console.log('\n📋 Permissions Verification:');
  try {
    const { data: permissions, error } = await supabase
      .from('permissions')
      .select('count')
      .limit(1);
    
    if (error) {
      console.log('❌ Permissions not accessible');
    } else {
      const { data: allPermissions } = await supabase.from('permissions').select('name');
      console.log(`✅ Found ${allPermissions.length} permissions`);
      results.data.permissions = allPermissions;
    }
  } catch (err) {
    console.log(`❌ Permissions error: ${err.message}`);
  }
  
  // Check subscription events
  console.log('\n📋 Subscription Events Verification:');
  try {
    const { data: events, error } = await supabase
      .from('subscription_events')
      .select('*')
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (error) {
      console.log('❌ Subscription events not accessible');
    } else {
      console.log(`✅ Found ${events.length} subscription events:`);
      events.forEach(event => {
        console.log(`  - ${event.event_type}: ${event.reason}`);
      });
      results.data.events = events;
    }
  } catch (err) {
    console.log(`❌ Subscription events error: ${err.message}`);
  }
  
  // Check payment methods
  console.log('\n📋 Payment Methods Verification:');
  try {
    const { data: methods, error } = await supabase
      .from('payment_methods')
      .select('*')
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (error) {
      console.log('❌ Payment methods not accessible');
    } else {
      console.log(`✅ Found ${methods.length} payment methods:`);
      methods.forEach(method => {
        console.log(`  - ${method.type} (${method.provider}): ${method.account_number}`);
      });
      results.data.methods = methods;
    }
  } catch (err) {
    console.log(`❌ Payment methods error: ${err.message}`);
  }
  
  // Check tier features
  console.log('\n📋 Tier Features Verification:');
  try {
    const { data: features, error } = await supabase
      .from('tier_features')
      .select('*')
      .eq('tier', 'pro');
    
    if (error) {
      console.log('❌ Tier features not accessible');
    } else {
      console.log(`✅ Found ${features.length} Pro tier features:`);
      features.slice(0, 3).forEach(feature => {
        console.log(`  - ${feature.feature_name}: ${feature.feature_description}`);
      });
      results.data.features = features;
    }
  } catch (err) {
    console.log(`❌ Tier features error: ${err.message}`);
  }
  
  // Check subscription usage
  console.log('\n📋 Subscription Usage Verification:');
  try {
    const { data: usage, error } = await supabase
      .from('subscription_usage')
      .select('*')
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (error) {
      console.log('❌ Subscription usage not accessible');
    } else {
      console.log(`✅ Found ${usage.length} usage metrics:`);
      usage.forEach(metric => {
        console.log(`  - ${metric.metric_name}: ${metric.metric_value}/${metric.limit_value || 'unlimited'}`);
      });
      results.data.usage = usage;
    }
  } catch (err) {
    console.log(`❌ Subscription usage error: ${err.message}`);
  }
  
  // Generate summary
  console.log('\n📋 Implementation Summary:');
  const tableCount = Object.values(results.tables).filter(t => t.status === '✅').length;
  const totalTables = Object.keys(results.tables).length;
  console.log(`Tables: ${tableCount}/${totalTables} created`);
  
  if (results.data.church) {
    console.log(`Demo Church: ${results.data.church.name} (${results.data.church.status})`);
  }
  
  if (results.data.teams) {
    console.log(`Teams: ${results.data.teams.length} created`);
  }
  
  if (results.data.members) {
    console.log(`Team Members: ${results.data.members.length} created`);
  }
  
  if (results.data.methods) {
    console.log(`Payment Methods: ${results.data.methods.length} created`);
  }
  
  if (results.data.features) {
    console.log(`Tier Features: ${results.data.features.length} created`);
  }
  
  // Final status
  const allTablesCreated = tableCount === totalTables;
  const hasDemoData = results.data.church && results.data.teams && results.data.members;
  const hasSubscriptionData = results.data.events && results.data.methods;
  
  if (allTablesCreated && hasDemoData && hasSubscriptionData) {
    console.log('\n🎉 Implementation completed successfully!');
    console.log('✅ All tables created');
    console.log('✅ Demo data populated');
    console.log('✅ Subscription data available');
    console.log('\n🚀 Ready to test enhanced features:');
    console.log('- Navigate to /teams for team management');
    console.log('- Navigate to /subscriptions for subscription management');
    console.log('- Navigate to /platform-dashboard for enhanced analytics');
  } else {
    console.log('\n⚠️ Implementation incomplete:');
    if (!allTablesCreated) console.log('❌ Some tables missing');
    if (!hasDemoData) console.log('❌ Demo data missing');
    if (!hasSubscriptionData) console.log('❌ Subscription data missing');
  }
}

async function main() {
  console.log('🚀 Starting Implementation Verification...');
  await verifyImplementation();
}

main();