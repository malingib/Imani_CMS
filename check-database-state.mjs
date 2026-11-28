import { createClient } from '@supabase/supabase-js';

// Use the service role key for admin access
const SUPABASE_URL = 'https://rmwqkqkhdkslezoskiol.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
});

async function checkDatabaseState() {
  console.log('🔍 Checking current database state...');
  
  // Check existing tables
  const tablesToCheck = [
    'teams',
    'team_members',
    'permissions',
    'subscription_events',
    'payment_methods',
    'tier_features',
    'subscription_usage',
    'subscription_changes'
  ];
  
  console.log('\n📋 Table Status:');
  for (const table of tablesToCheck) {
    try {
      const { data, error } = await supabase.from(table).select('count').limit(1);
      if (error) {
        if (error.code === 'PGRST116') {
          console.log(`❌ Table ${table}: Does not exist`);
        } else {
          console.log(`❌ Table ${table}: Error - ${error.message}`);
        }
      } else {
        console.log(`✅ Table ${table}: Exists`);
      }
    } catch (err) {
      console.log(`❌ Table ${table}: Not accessible`);
    }
  }
  
  // Check demo church
  console.log('\n📋 Demo Church Status:');
  const { data: church, error: churchError } = await supabase
    .from('churches')
    .select('id, name, status, tier')
    .eq('id', '00000000-0000-0000-0000-000000000001')
    .single();
  
  if (churchError) {
    console.log('❌ Demo church not found');
  } else {
    console.log(`✅ Demo church: ${church.name} (${church.status}, ${church.tier})`);
  }
  
  // Check existing subscription
  console.log('\n📋 Subscription Status:');
  const { data: subscription, error: subError } = await supabase
    .from('subscriptions')
    .select('id, tier, status')
    .eq('church_id', '00000000-0000-0000-0000-000000000001')
    .single();
  
  if (subError) {
    console.log('❌ Subscription not found');
  } else {
    console.log(`✅ Subscription: ${subscription.tier} (${subscription.status})`);
  }
  
  // Check existing teams
  console.log('\n📋 Teams Status:');
  const { data: teams, error: teamsError } = await supabase
    .from('teams')
    .select('name')
    .eq('church_id', '00000000-0000-0000-0000-000000000001');
  
  if (teamsError) {
    console.log('❌ Teams not accessible');
  } else {
    console.log(`✅ Found ${teams.length} teams:`);
    teams.forEach(team => {
      console.log(`  - ${team.name}`);
    });
  }
  
  // Check church columns
  console.log('\n📋 Church Table Columns:');
  const { data: sampleChurch, error: sampleError } = await supabase
    .from('churches')
    .select('*')
    .limit(1);
  
  if (sampleError) {
    console.log('❌ Could not fetch church data');
  } else {
    console.log('Available columns:', Object.keys(sampleChurch[0] || {}));
  }
}

async function main() {
  console.log('🚀 Starting Database State Check...');
  await checkDatabaseState();
}

main();