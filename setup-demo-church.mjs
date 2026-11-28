import { createClient } from '@supabase/supabase-js';

// Use the URL from the environment file
const SUPABASE_URL = 'https://rmwqkqkhdkslezoskiol.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_ANON_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_ANON_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

async function checkConnection() {
  try {
    console.log('🔍 Testing Supabase connection...');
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
    console.log('\n📝 Setting up Demo Church...');
    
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
      // Create demo church
      const { error: insertError } = await supabase
        .from('churches')
        .insert({
          id: '00000000-0000-0000-0000-000000000001',
          name: 'Demo Church',
          slug: 'demo-church',
          tier: 'pro',
          status: 'active',
          billing_plan: 'pro',
          billing_cycle_days: 30,
          auto_renew: true,
          billing_email: 'billing@demochurch.com',
          invoicing_preferences: { email: true, sms: false },
          custom_tier_features: {},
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
    
    // Create sample teams
    console.log('📝 Setting up Demo Teams...');
    const teams = [
      { name: 'Leadership Team', description: 'Church leadership and pastoral staff', color: '#6366f1' },
      { name: 'Finance Team', description: 'Church financial management and accounting', color: '#10b981' },
      { name: 'Ministry Team', description: 'Ministry and outreach coordinators', color: '#f59e0b' },
      { name: 'Technical Team', description: 'IT and technical support', color: '#8b5cf6' }
    ];
    
    for (const team of teams) {
      const { data: existingTeam, error: teamError } = await supabase
        .from('teams')
        .select('id')
        .eq('church_id', '00000000-0000-0000-0000-000000000001')
        .eq('name', team.name)
        .single();
      
      if (teamError && teamError.code !== 'PGRST116') {
        console.warn(`Warning: Could not check team ${team.name}: ${teamError.message}`);
      }
      
      if (!existingTeam) {
        const { error: insertTeamError } = await supabase
          .from('teams')
          .insert({
            church_id: '00000000-0000-0000-0000-000000000001',
            name: team.name,
            description: team.description,
            color: team.color,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });
        
        if (insertTeamError) {
          console.warn(`Warning: Could not create team ${team.name}: ${insertTeamError.message}`);
        } else {
          console.log(`✅ Team ${team.name} created successfully`);
        }
      } else {
        console.log(`✅ Team ${team.name} already exists`);
      }
    }
    
    console.log('\n🎉 Demo church setup completed!');
    console.log('\n📋 Demo Church Details:');
    console.log('- ID: 00000000-0000-0000-0000-000000000001');
    console.log('- Name: Demo Church');
    console.log('- Tier: Pro');
    console.log('- Status: Active');
    console.log('- Subscription: Active (Pro Tier)');
    console.log('- Teams: Leadership, Finance, Ministry, Technical');
    
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    throw error;
  }
}

async function main() {
  console.log('🚀 Starting Demo Church Setup...');
  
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