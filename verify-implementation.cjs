// Simple verification script to check if our implementation files exist
const fs = require('fs');

console.log('=== Verifying Imani CMS Implementation ===\n');

// Check if components are properly created
const components = [
  'src/components/SelfRegistrationForm.tsx',
  'src/components/RegistrationRequestsDashboard.tsx',
  'src/components/PublicSelfRegistration.tsx',
  'src/components/LandingPage.tsx',
];

console.log('Checking components...');
components.forEach(component => {
  if (fs.existsSync(component)) {
    console.log(`✅ ${component} exists`);
  } else {
    console.log(`❌ ${component} not found`);
  }
});

// Check if routes are properly updated
console.log('\nChecking routes...');
try {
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

// Check if types are updated
console.log('\nChecking types...');
try {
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

// Check if services exist
console.log('\nChecking services...');
const services = [
  'src/lib/self-registration-service.ts',
  'src/lib/self-registration-service.sql',
  'src/lib/smtpService.ts',
];

services.forEach(service => {
  if (fs.existsSync(service)) {
    console.log(`✅ ${service} exists`);
  } else {
    console.log(`❌ ${service} not found`);
  }
});

// Check if routes are added to AppRoutesEnhanced
console.log('\nChecking AppRoutesEnhanced...');
try {
  const appRoutesContent = fs.readFileSync('components/AppRoutesEnhanced.tsx', 'utf8');
  
  if (appRoutesContent.includes('PublicSelfRegistration')) {
    console.log('✅ PublicSelfRegistration route added');
  } else {
    console.log('❌ PublicSelfRegistration route not found');
  }
  
  if (appRoutesContent.includes('RegistrationRequestsDashboard')) {
    console.log('✅ RegistrationRequestsDashboard route added');
  } else {
    console.log('❌ RegistrationRequestsDashboard route not found');
  }
} catch (error) {
  console.log('❌ Error checking AppRoutesEnhanced:', error.message);
}

// Check if navigation is updated
console.log('\nChecking navigation...');
try {
  const sidebarContent = fs.readFileSync('components/enhanced/EnhancedSidebar.tsx', 'utf8');
  
  if (sidebarContent.includes('registration-requests')) {
    console.log('✅ registration-requests navigation item added');
  } else {
    console.log('❌ registration-requests navigation item not found');
  }
} catch (error) {
  console.log('❌ Error checking navigation:', error.message);
}

console.log('\n=== Verification Complete ===');