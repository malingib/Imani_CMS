import { createClient } from '@supabase/supabase-js';

// Use the service role key for admin access
const SUPABASE_URL = 'https://rmwqkqkhdkslezoskiol.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
});

async function verifyMigrations() {
  try {
    console.log('🔍 Verifying Enhanced Migrations...');
    
    // Check if enhanced tables exist
    const tablesToCheck = [
      'teams',
      'team_members', 
      'permissions',
      'subscription_events',
      'payment_methods',
      'subscription_changes',
      'tier_features',
      'subscription_usage'
    ];
    
    console.log('\n📋 Checking Tables:');
    for (const table of tablesToCheck) {
      try {
        const { data, error } = await supabase.from(table).select('count').limit(1);
        if (error) {
          console.log(`❌ Table ${table}: ${error.message}`);
        } else {
          console.log(`✅ Table ${table}: Exists`);
        }
      } catch (err) {
        console.log(`❌ Table ${table}: Not accessible`);
      }
    }
    
    // Check demo teams
    console.log('\n📋 Checking Demo Teams:');
    const { data: teams, error: teamsError } = await supabase
      .from('teams')
      .select('*')
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (teamsError) {
      console.log('❌ Error fetching teams:', teamsError.message);
    } else {
      console.log(`✅ Found ${teams.length} demo teams:`);
      teams.forEach(team => {
        console.log(`  - ${team.name}: ${team.description}`);
      });
    }
    
    // Check permissions
    console.log('\n📋 Checking Permissions:');
    const { data: permissions, error: permissionsError } = await supabase
      .from('permissions')
      .select('count')
      .limit(1);
    
    if (permissionsError) {
      console.log('❌ Error fetching permissions:', permissionsError.message);
    } else {
      console.log(`✅ Permissions table exists`);
    }
    
    // Check subscription events
    console.log('\n📋 Checking Subscription Events:');
    const { data: events, error: eventsError } = await supabase
      .from('subscription_events')
      .select('*')
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (eventsError) {
      console.log('❌ Error fetching subscription events:', eventsError.message);
    } else {
      console.log(`✅ Found ${events.length} subscription events:`);
      events.forEach(event => {
        console.log(`  - ${event.event_type}: ${event.reason}`);
      });
    }
    
    // Check payment methods
    console.log('\n📋 Checking Payment Methods:');
    const { data: methods, error: methodsError } = await supabase
      .from('payment_methods')
      .select('*')
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (methodsError) {
      console.log('❌ Error fetching payment methods:', methodsError.message);
    } else {
      console.log(`✅ Found ${methods.length} payment methods:`);
      methods.forEach(method => {
        console.log(`  - ${method.type} (${method.provider}): ${method.account_number}`);
      });
    }
    
    // Check tier features
    console.log('\n📋 Checking Tier Features:');
    const { data: features, error: featuresError } = await supabase
      .from('tier_features')
      .select('*')
      .eq('tier', 'pro');
    
    if (featuresError) {
      console.log('❌ Error fetching tier features:', featuresError.message);
    } else {
      console.log(`✅ Found ${features.length} Pro tier features:`);
      features.slice(0, 3).forEach(feature => {
        console.log(`  - ${feature.feature_name}: ${feature.feature_description}`);
      });
    }
    
    // Check subscription usage
    console.log('\n📋 Checking Subscription Usage:');
    const { data: usage, error: usageError } = await supabase
      .from('subscription_usage')
      .select('*')
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (usageError) {
      console.log('❌ Error fetching subscription usage:', usageError.message);
    } else {
      console.log(`✅ Found ${usage.length} usage metrics:`);
      usage.forEach(metric => {
        console.log(`  - ${metric.metric_name}: ${metric.metric_value}/${metric.limit_value || 'unlimited'}`);
      });
    }
    
    console.log('\n🎉 Verification completed!');
    
  } catch (error) {
    console.error('❌ Verification failed:', error.message);
  }
}

async function main() {
  console.log('🚀 Starting Migration Verification...');
  await verifyMigrations();
}

main();