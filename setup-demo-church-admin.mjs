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

async function setupDemoChurch() {
  try {
    console.log('\n📝 Setting up Demo Church with admin access...');
    
    // Check if demo church exists
    const { data: existingChurch, error: churchError } = await supabase
      .from('churches')
      .select('id')
      .eq('id', '00000000-0000-0000-0000-000000000001')
      .single();
    
    if (churchError && churchError.code !== 'PGRST116') {
      throw new Error(`Error checking existing church: ${churchError.message}`);
    }
    
    if (!existingChurch) {
      // Create demo church with basic fields only
      const { error: insertError } = await supabase
        .from('churches')
        .insert({
          id: '00000000-0000-0000-0000-000000000001',
          name: 'Demo Church',
          slug: 'demo-church',
          tier: 'pro',
          status: 'active',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      
      if (insertError) {
        throw new Error(`Error creating demo church: ${insertError.message}`);
      }
      console.log('✅ Demo church created successfully');
    } else {
      console.log('✅ Demo church already exists');
    }
    
    // Create demo subscription
    console.log('📝 Setting up Demo Subscription...');
    const { data: existingSubscription, error: subscriptionError } = await supabase
      .from('subscriptions')
      .select('id')
      .eq('church_id', '00000000-0000-0000-0000-000000000001')
      .single();
    
    if (subscriptionError && subscriptionError.code !== 'PGRST116') {
      throw new Error(`Error checking existing subscription: ${subscriptionError.message}`);
    }
    
    if (!existingSubscription) {
      // Create demo subscription
      const { error: insertSubError } = await supabase
        .from('subscriptions')
        .insert({
          church_id: '00000000-0000-0000-0000-000000000001',
          tier: 'pro',
          status: 'active',
          start_date: new Date().toISOString(),
          end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      
      if (insertSubError) {
        throw new Error(`Error creating demo subscription: ${insertSubError.message}`);
      }
      console.log('✅ Demo subscription created successfully');
    } else {
      console.log('✅ Demo subscription already exists');
    }
    
    console.log('\n🎉 Demo church setup completed!');
    console.log('\n📋 Demo Church Details:');
    console.log('- ID: 00000000-0000-0000-0000-000000000001');
    console.log('- Name: Demo Church');
    console.log('- Tier: Pro');
    console.log('- Status: Active');
    console.log('- Subscription: Active (Pro Tier)');
    
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    throw error;
  }
}

async function main() {
  console.log('🚀 Starting Demo Church Setup with Admin Access...');
  
  const isConnected = await checkConnection();
  if (!isConnected) {
    console.log('❌ Cannot connect to Supabase. Please check your connection and credentials.');
    return;
  }
  
  try {
    await setupDemoChurch();
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    process.exit(1);
  }
}

main();