// Test script to verify the implementation
import { verifySMTPConnection, sendTestEmail } from './src/lib/smtpService.js';

async function testImplementation() {
  console.log('=== Testing Imani CMS Implementation ===\n');
  
  // Test 1: SMTP Configuration
  console.log('Test 1: Testing SMTP configuration...');
  try {
    const isConnected = await verifySMTPConnection();
    console.log(`SMTP connection: ${isConnected ? '✅ SUCCESS' : '❌ FAILED'}`);
    
    if (isConnected) {
      console.log('✅ SMTP is properly configured and connected');
      
      // Test 2: Send test email
      console.log('\nTest 2: Sending test email...');
      const testEmail = 'test@example.com';
      console.log(`Sending test email to: ${testEmail}`);
      
      const result = await sendTestEmail(testEmail);
      
      if (result.success) {
        console.log('✅ Test email sent successfully!');
        console.log(`Message ID: ${result.messageId}`);
      } else {
        console.log('❌ Failed to send test email:', result.error);
      }
    } else {
      console.log('\n❌ SMTP connection failed. Please check the configuration.');
    }
  } catch (error) {
    console.error('❌ Error testing SMTP:', error.message);
  }
  
  // Test 3: Check if components are properly created
  console.log('\nTest 3: Checking components...');
  
  const components = [
    'src/components/SelfRegistrationForm.tsx',
    'src/components/RegistrationRequestsDashboard.tsx',
    'src/components/PublicSelfRegistration.tsx',
    'src/components/LandingPage.tsx',
  ];
  
  components.forEach(component => {
    try {
      const fs = require('fs');
      if (fs.existsSync(component)) {
        console.log(`✅ ${component} exists`);
      } else {
        console.log(`❌ ${component} not found`);
      }
    } catch (error) {
      console.log(`❌ Error checking ${component}:`, error.message);
    }
  });
  
  // Test 4: Check if routes are properly updated
  console.log('\nTest 4: Checking routes...');
  
  try {
    const fs = require('fs');
    const routerContent = fs.readFileSync('src/lib/router.ts', 'utf8');
    
    if (routerContent.includes('SELF_REGISTRATION')) {
      console.log('✅ SELF_REGISTRATION route added');
    } else {
      console.log('❌ SELF_REGISTRATION route not found');
    }
    
    if (routerContent.includes('REGISTRATION_REQUESTS')) {
      console.log('✅ REGISTRATION_REQUESTS route added');
    } else {
      console.log('❌ REGISTRATION_REQUESTS route not found');
    }
  } catch (error) {
    console.log('❌ Error checking routes:', error.message);
  }
  
  // Test 5: Check if types are updated
  console.log('\nTest 5: Checking types...');
  
  try {
    const fs = require('fs');
    const typesContent = fs.readFileSync('types.ts', 'utf8');
    
    if (typesContent.includes('SELF_REGISTRATION')) {
      console.log('✅ SELF_REGISTRATION type added');
    } else {
      console.log('❌ SELF_REGISTRATION type not found');
    }
    
    if (typesContent.includes('REGISTRATION_REQUESTS')) {
      console.log('✅ REGISTRATION_REQUESTS type added');
    } else {
      console.log('❌ REGISTRATION_REQUESTS type not found');
    }
  } catch (error) {
    console.log('❌ Error checking types:', error.message);
  }
  
  console.log('\n=== Implementation Test Complete ===');
}

// Run the test
testImplementation().catch(console.error);