import { createClient } from '@supabase/supabase-js';

// Use the service role key for admin access
const SUPABASE_URL = 'https://rmwqkqkhdkslezoskiol.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
});

async function checkDatabaseState() {
  try {
    console.log('🔍 Checking database state...');
    
    // Check churches
    const { data: churches, error: churchError } = await supabase
      .from('churches')
      .select('*')
      .eq('id', '00000000-0000-0000-0000-000000000001');
    
    if (churchError) {
      console.error('Error fetching churches:', churchError);
    } else {
      console.log('\n📋 Demo Church:', churches[0] || 'Not found');
    }
    
    // Check subscriptions
    const { data: subscriptions, error: subscriptionError } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('church_id', '00000000-0000-0000-0000-000000000001');
    
    if (subscriptionError) {
      console.error('Error fetching subscriptions:', subscriptionError);
    } else {
      console.log('\n📋 Demo Subscriptions:', subscriptions[0] || 'Not found');
    }
    
    // Check if enhanced tables exist
    const tablesToCheck = ['teams', 'team_members', 'permissions', 'role_permissions', 'custom_roles'];
    
    for (const table of tablesToCheck) {
      try {
        const { data, error } = await supabase.from(table).select('count').limit(1);
        if (error) {
          console.log(`❌ Table ${table}: ${error.message}`);
        } else {
          console.log(`✅ Table ${table}: Exists`);
        }
      } catch (err) {
        console.log(`❌ Table ${table}: Not accessible or doesn't exist`);
      }
    }
    
    // Check current active church
    const { data: activeChurch, error: activeError } = await supabase
      .from('churches')
      .select('id, name, status')
      .eq('status', 'active')
      .limit(5);
    
    if (activeError) {
      console.error('Error fetching active churches:', activeError);
    } else {
      console.log('\n📋 Active Churches:', activeChurch);
    }
    
  } catch (error) {
    console.error('❌ Check failed:', error.message);
  }
}

async function main() {
  console.log('🚀 Checking Database State...');
  await checkDatabaseState();
}

main();