/**
 * Dembrandt Skill Test
 * 
 * Test the Dembrandt skill implementation
 */

import DembrandtSkill from './dembrandt-skill.js';

// Create skill instance
const dembrandt = new DembrandtSkill();

async function runTests() {
  console.log('🧪 Dembrandt Skill Tests');
  console.log('=========================');
  
  // Test 1: Check installation
  console.log('\n📋 Test 1: Check Installation');
  console.log('---------------------------');
  
  const installation = await dembrandt.checkInstallation();
  if (installation.installed) {
    console.log(`✅ Dembrandt is installed (version ${installation.version})`);
  } else {
    console.log('❌ Dembrandt is not installed');
    console.log('Error:', installation.error);
    console.log('Please run: npm install -g dembrandt');
    return;
  }
  
  // Test 2: Check browser installation
  console.log('\n🌐 Test 2: Check Browser Installation');
  console.log('-----------------------------------');
  
  try {
    const browserResult = await dembrandt.installBrowser();
    if (browserResult.success) {
      console.log('✅ Browser is ready');
    } else {
      console.log('⚠️ Browser installation:', browserResult.error);
      console.log('This is normal if installation is in progress');
    }
  } catch (error) {
    console.log('⚠️ Browser check failed:', error.message);
  }
  
  // Test 3: Test extraction with a simple site
  console.log('\n🔍 Test 3: Test Extraction');
  console.log('-------------------------');
  
  try {
    const result = await dembrandt.extract('https://httpbin.org/html', {
      format: 'json',
      mobile: true
    });
    
    if (result.success) {
      console.log('✅ Extraction successful!');
      console.log('📊 Result keys:', Object.keys(result.result || {}));
      
      // Check if we got expected data
      if (result.result.colors) {
        console.log(`🎨 Found ${result.result.colors.length} colors`);
      }
      if (result.result.typography) {
        console.log(`📝 Found ${result.result.typography.length} typography elements`);
      }
    } else {
      console.log('❌ Extraction failed:', result.error);
    }
  } catch (error) {
    console.log('❌ Extraction test failed:', error.message);
  }
  
  // Test 4: Test element extraction
  console.log('\n🎨 Test 4: Test Element Extraction');
  console.log('---------------------------------');
  
  try {
    const colors = await dembrandt.extractElement('https://httpbin.org/html', 'colors');
    if (colors.success) {
      console.log('✅ Color extraction successful!');
      console.log('🎨 Colors found:', colors.result.colors?.length || 0);
    } else {
      console.log('❌ Color extraction failed:', colors.error);
    }
  } catch (error) {
    console.log('❌ Color extraction test failed:', error.message);
  }
  
  // Test 5: Test accessibility analysis
  console.log('\n♿ Test 5: Test Accessibility Analysis');
  console.log('-----------------------------------');
  
  try {
    const accessibility = await dembrandt.analyzeAccessibility('https://httpbin.org/html');
    if (accessibility.success) {
      console.log('✅ Accessibility analysis successful!');
      if (accessibility.result.findings) {
        console.log('🔍 Findings:', accessibility.result.findings.length);
      }
    } else {
      console.log('❌ Accessibility analysis failed:', accessibility.error);
    }
  } catch (error) {
    console.log('❌ Accessibility analysis test failed:', error.message);
  }
  
  console.log('\n🎉 Tests completed!');
}

// Run tests if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runTests().catch(console.error);
}

export { runTests };