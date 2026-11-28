import { createClient } from '@supabase/supabase-js';

// Use the service role key for admin access
const SUPABASE_URL = 'https://rmwqkqkhdkslezoskiol.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
});

async function checkConnection() {
  try {
    console.log('🔍 Testing Supabase connection with service role...');
    const { data, error } = await supabase.from('churches').select('count').limit(1);
    if (error) {
      console.error('Connection error:', error);
      return false;
    }
    console.log('✅ Connection successful');
    return true;
  } catch (err) {
    console.error('Connection failed:', err);
    return false;
  }
}

async function setupDemoSubscription() {
  try {
    console.log('\n📝 Setting up Demo Subscription...');
    
    // Check if demo subscription exists
    const { data: existingSubscription, error: subscriptionError } = await supabase
      .from('subscriptions')
      .select('id')
      .eq('church_id', '00000000-0000-0000-0000-000000000001')
      .single();
    
    if (subscriptionError && subscriptionError.code !== 'PGRST116') {
      throw new Error(`Error checking existing subscription: ${subscriptionError.message}`);
    }
    
    if (!existingSubscription) {
      // Create demo subscription without updated_at field
      const { error: insertSubError } = await supabase
        .from('subscriptions')
        .insert({
          church_id: '00000000-0000-0000-0000-000000000001',
          tier: 'pro',
          status: 'active',
          start_date: new Date().toISOString(),
          end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          created_at: new Date().toISOString()
        });
      
      if (insertSubError) {
        throw new Error(`Error creating demo subscription: ${insertSubError.message}`);
      }
      console.log('✅ Demo subscription created successfully');
    } else {
      console.log('✅ Demo subscription already exists');
    }
    
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    throw error;
  }
}

async function main() {
  console.log('🚀 Starting Demo Subscription Setup...');
  
  const isConnected = await checkConnection();
  if (!isConnected) {
    console.log('❌ Cannot connect to Supabase. Please check your connection and credentials.');
    return;
  }
  
  try {
    await setupDemoSubscription();
    console.log('\n🎉 Demo subscription setup completed!');
    console.log('\n📋 Demo Church Details:');
    console.log('- ID: 00000000-0000-0000-0000-000000000001');
    console.log('- Name: Demo Church');
    console.log('- Tier: Pro');
    console.log('- Status: Active');
    console.log('- Subscription: Active (Pro Tier)');
    
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    process.exit(1);
  }
}

main();