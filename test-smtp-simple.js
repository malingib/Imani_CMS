// Simple SMTP test script
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
import nodemailer from 'nodemailer';

// SMTP Configuration from environment variables
const SMTP_HOST = process.env.VITE_SMTP_HOST || 'mail.talksasa.com';
const SMTP_PORT = parseInt(process.env.VITE_SMTP_PORT || '587');
const SMTP_ENCRYPTION = process.env.VITE_SMTP_ENCRYPTION || 'tls';
const SMTP_USERNAME = process.env.VITE_SMTP_USERNAME || 'no-reply@mobiwave.co.ke';
const SMTP_PASSWORD = process.env.VITE_SMTP_PASSWORD || 'Deverper@25%';
const CONTACT_MAIL_FROM = process.env.VITE_CONTACT_MAIL_FROM || 'no-reply@mobiwave.co.ke';

console.log('=== Testing SMTP Configuration ===\n');
console.log('SMTP Configuration:');
console.log(`Host: ${SMTP_HOST}`);
console.log(`Port: ${SMTP_PORT}`);
console.log(`Encryption: ${SMTP_ENCRYPTION}`);
console.log(`Username: ${SMTP_USERNAME}`);
console.log(`From: ${CONTACT_MAIL_FROM}\n`);

// Create transporter
const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_ENCRYPTION === 'ssl', // true for 465, false for other ports
  auth: {
    user: SMTP_USERNAME,
    pass: SMTP_PASSWORD,
  },
});

// Verify SMTP connection
async function verifySMTPConnection() {
  try {
    await transporter.verify();
    console.log('✅ SMTP connection successful');
    return true;
  } catch (error) {
    console.error('❌ SMTP connection failed:', error.message);
    return false;
  }
}

// Send test email
async function sendTestEmail() {
  const testEmail = process.env.TEST_EMAIL || 'test@example.com';
  console.log(`\nSending test email to: ${testEmail}`);
  
  try {
    const mailOptions = {
      from: `"Imani CMS" <${CONTACT_MAIL_FROM}>`,
      to: testEmail,
      subject: 'Test Email from Imani CMS',
      text: 'This is a test email to verify SMTP configuration.',
      html: '<p>This is a <strong>test email</strong> to verify SMTP configuration.</p>',
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Test email sent successfully!');
    console.log(`Message ID: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error('❌ Failed to send test email:', error.message);
    return false;
  }
}

// Run tests
async function runTests() {
  // Test 1: Verify SMTP connection
  console.log('Test 1: Verifying SMTP connection...');
  const isConnected = await verifySMTPConnection();
  
  if (!isConnected) {
    console.log('\n❌ SMTP connection failed. Please check the configuration.');
    return;
  }
  
  // Test 2: Send test email
  console.log('\nTest 2: Sending test email...');
  const emailSent = await sendTestEmail();
  
  if (emailSent) {
    console.log('\n✅ All tests passed!');
  } else {
    console.log('\n❌ Some tests failed.');
  }
  
  console.log('\n=== SMTP Test Complete ===');
}

// Run the tests
runTests().catch(console.error);