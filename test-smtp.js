import { verifySMTPConnection, sendTestEmail } from './src/lib/smtpService.js';

async function testSMTP() {
  console.log('=== Testing SMTP Configuration ===\n');
  
  // Test 1: Verify SMTP connection
  console.log('Test 1: Verifying SMTP connection...');
  try {
    const isConnected = await verifySMTPConnection();
    console.log(`SMTP connection: ${isConnected ? '✅ SUCCESS' : '❌ FAILED'}`);
    
    if (!isConnected) {
      console.log('\n❌ SMTP connection failed. Please check the configuration.');
      return;
    }
  } catch (error) {
    console.error('❌ Error verifying SMTP connection:', error.message);
    return;
  }
  
  // Test 2: Send test email
  console.log('\nTest 2: Sending test email...');
  try {
    const testEmail = process.env.TEST_EMAIL || 'test@example.com';
    console.log(`Sending test email to: ${testEmail}`);
    
    const result = await sendTestEmail(testEmail);
    
    if (result.success) {
      console.log('✅ Test email sent successfully!');
      console.log(`Message ID: ${result.messageId}`);
    } else {
      console.log('❌ Failed to send test email:', result.error);
    }
  } catch (error) {
    console.error('❌ Error sending test email:', error.message);
  }
  
  console.log('\n=== SMTP Test Complete ===');
}

// Run the test
testSMTP().catch(console.error);