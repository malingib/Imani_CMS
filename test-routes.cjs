// Test script to verify routes are properly configured
const fs = require('fs');

console.log('=== Testing Imani CMS Routes ===\n');

// Test 1: Check if routes are properly defined in router.ts
console.log('Test 1: Checking router.ts...');
try {
  const routerContent = fs.readFileSync('src/lib/router.ts', 'utf8');
  
  const requiredRoutes = [
    'SELF_REGISTRATION',
    'REGISTRATION_REQUESTS'
  ];
  
  requiredRoutes.forEach(route => {
    if (routerContent.includes(route)) {
      console.log(`✅ ${route} route defined`);
    } else {
      console.log(`❌ ${route} route not found`);
    }
  });
} catch (error) {
  console.log('❌ Error checking router.ts:', error.message);
}

// Test 2: Check if routes are added to AppRoutesEnhanced.tsx
console.log('\nTest 2: Checking AppRoutesEnhanced.tsx...');
try {
  const appRoutesContent = fs.readFileSync('components/AppRoutesEnhanced.tsx', 'utf8');
  
  const requiredImports = [
    'SelfRegistrationForm',
    'RegistrationRequestsDashboard',
    'PublicSelfRegistration',
    'RegistrationRequestsPage'
  ];
  
  requiredImports.forEach(importName => {
    if (appRoutesContent.includes(importName)) {
      console.log(`✅ ${importName} imported`);
    } else {
      console.log(`❌ ${importName} not found`);
    }
  });
  
  const requiredRoutes = [
    'ROUTES.SELF_REGISTRATION.path',
    'ROUTES.REGISTRATION_REQUESTS.path'
  ];
  
  requiredRoutes.forEach(route => {
    if (appRoutesContent.includes(route)) {
      console.log(`✅ ${route} route added`);
    } else {
      console.log(`❌ ${route} route not found`);
    }
  });
} catch (error) {
  console.log('❌ Error checking AppRoutesEnhanced.tsx:', error.message);
}

// Test 3: Check if components exist
console.log('\nTest 3: Checking components...');
const components = [
  'src/components/SelfRegistrationForm.tsx',
  'src/components/RegistrationRequestsDashboard.tsx',
  'src/components/PublicSelfRegistration.tsx',
  'src/components/LandingPage.tsx',
  'components/RegistrationRequestsPage.tsx'
];

components.forEach(component => {
  if (fs.existsSync(component)) {
    console.log(`✅ ${component} exists`);
  } else {
    console.log(`❌ ${component} not found`);
  }
});

// Test 4: Check if types are updated
console.log('\nTest 4: Checking types.ts...');
try {
  const typesContent = fs.readFileSync('types.ts', 'utf8');
  
  const requiredTypes = [
    'SELF_REGISTRATION',
    'REGISTRATION_REQUESTS'
  ];
  
  requiredTypes.forEach(type => {
    if (typesContent.includes(type)) {
      console.log(`✅ ${type} type added`);
    } else {
      console.log(`❌ ${type} type not found`);
    }
  });
} catch (error) {
  console.log('❌ Error checking types.ts:', error.message);
}

// Test 5: Check if navigation is updated
console.log('\nTest 5: Checking navigation...');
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

console.log('\n=== Route Test Complete ===');