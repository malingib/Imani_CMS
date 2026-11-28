#!/usr/bin/env node

// Script to apply enhanced migrations and set up demo church data
const { createClient } = require('@supabase/supabase-js');

// Supabase configuration
const SUPABASE_URL = 'https://fc4e1730afce43db333d408eb16b4a35771e52ab.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_SERVICE_KEY) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

async function applyMigrations() {
  console.log('🚀 Starting migration process...');
  
  try {
    // 1. Create or update demo church
    console.log('📝 Setting up Demo Church...');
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
    
    // 2. Create demo subscription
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
    
    // 3. Create demo teams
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
        throw new Error(`Error checking team ${team.name}: ${teamError.message}`);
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
    
    // 4. Create demo users and team members
    console.log('📝 Setting up Demo Team Members...');
    
    // Demo users data
    const demoUsers = [
      { email: 'pastor@demochurch.com', role: 'PASTOR', name: 'Pastor John', team: 'Leadership Team' },
      { email: 'admin@demochurch.com', role: 'ADMIN', name: 'Sarah Admin', team: 'Leadership Team' },
      { email: 'treasurer@demochurch.com', role: 'TREASURER', name: 'David Treasurer', team: 'Finance Team' },
      { email: 'secretary@demochurch.com', role: 'SECRETARY', name: 'Mary Secretary', team: 'Leadership Team' },
      { email: 'staff1@demochurch.com', role: 'STAFF', name: 'Peter Staff', team: 'Ministry Team' },
      { email: 'staff2@demochurch.com', role: 'STAFF', name: 'Emma Staff', team: 'Technical Team' }
    ];
    
    for (const user of demoUsers) {
      // First, create the user in auth.users
      const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
        email: user.email,
        email_confirm: true,
        user_metadata: {
          name: user.name,
          role: user.role
        }
      });
      
      if (authError && authError.code !== '23505') { // 23505 is unique constraint violation
        console.warn(`Warning: Could not create auth user ${user.email}: ${authError.message}`);
        continue;
      }
      
      if (authUser && authUser.user) {
        // Get the team
        const { data: team } = await supabase
          .from('teams')
          .select('id')
          .eq('church_id', '00000000-0000-0000-0000-000000000001')
          .eq('name', user.team)
          .single();
        
        if (team) {
          // Add team member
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
            console.warn(`Warning: Could not add ${user.name} to team: ${memberError.message}`);
          } else {
            console.log(`✅ ${user.name} added to ${user.team}`);
          }
        } else {
          console.warn(`Warning: Team ${user.team} not found for ${user.name}`);
        }
      }
    }
    
    // 5. Create sample subscription events
    console.log('📝 Creating sample subscription events...');
    const subscriptionEvents = [
      {
        event_type: 'created',
        old_status: null,
        new_status: 'active',
        reason: 'Initial subscription setup',
        metadata: { tier: 'pro', monthly_fee: 3000 }
      },
      {
        event_type: 'activated',
        old_status: 'trialing',
        new_status: 'active',
        reason: 'Trial period completed',
        metadata: { activation_date: new Date().toISOString() }
      }
    ];
    
    for (const event of subscriptionEvents) {
      const { error: eventError } = await supabase
        .from('subscription_events')
        .insert({
          church_id: '00000000-0000-0000-0000-000000000001',
          subscription_id: '00000000-0000-0000-0000-000000000001',
          event_type: event.event_type,
          old_status: event.old_status,
          new_status: event.new_status,
          reason: event.reason,
          metadata: event.metadata,
          triggered_by: '00000000-0000-0000-0000-000000000001', // Demo user ID
          created_at: new Date().toISOString()
        });
      
      if (eventError) {
        console.warn(`Warning: Could not create subscription event: ${eventError.message}`);
      }
    }
    
    // 6. Create sample payment methods
    console.log('📝 Creating sample payment methods...');
    const paymentMethods = [
      {
        type: 'mpesa',
        provider: 'M-PESA',
        account_number: '0722123456',
        is_default: true,
        metadata: { phone_verified: true }
      },
      {
        type: 'bank',
        provider: 'KCB Bank',
        account_number: '1234567890',
        is_default: false,
        metadata: { account_name: 'Demo Church', branch: 'Nairobi' }
      }
    ];
    
    for (const method of paymentMethods) {
      const { error: methodError } = await supabase
        .from('payment_methods')
        .insert({
          church_id: '00000000-0000-0000-0000-000000000001',
          type: method.type,
          provider: method.provider,
          account_number: method.account_number,
          is_default: method.is_default,
          metadata: method.metadata,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      
      if (methodError) {
        console.warn(`Warning: Could not create payment method: ${methodError.message}`);
      }
    }
    
    console.log('🎉 Migration completed successfully!');
    console.log('\n📋 Summary of created records:');
    console.log('- Demo Church: 00000000-0000-0000-0000-000000000001');
    console.log('- Demo Subscription: Active Pro Tier');
    console.log('- 4 Demo Teams: Leadership, Finance, Ministry, Technical');
    console.log('- 6 Demo Users with different roles');
    console.log('- Sample subscription events and payment methods');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  }
}

// Run the migration
applyMigrations();