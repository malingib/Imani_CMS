/**
 * Dembrandt Skill Examples
 * 
 * These examples demonstrate how to use the Dembrandt skill
 * to extract design systems from websites.
 */

import DembrandtSkill from './dembrandt-skill.js';

// Create skill instance
const dembrandt = new DembrandtSkill();

/**
 * Example 1: Basic extraction
 */
async function basicExtraction() {
  console.log('🔍 Example 1: Basic Design System Extraction');
  console.log('===========================================');
  
  try {
    const result = await dembrandt.extract('https://dembrandt.com');
    console.log('✅ Extraction successful!');
    console.log('📊 Result:', JSON.stringify(result, null, 2));
    return result;
  } catch (error) {
    console.error('❌ Extraction failed:', error.message);
    return null;
  }
}

/**
 * Example 2: Extract specific elements
 */
async function extractSpecificElements() {
  console.log('\n🎨 Example 2: Extract Design Elements');
  console.log('=====================================');
  
  const elements = ['colors', 'typography', 'spacing'];
  
  for (const element of elements) {
    console.log(`\n📋 Extracting ${element}...`);
    try {
      const result = await dembrandt.extractElement('https://dembrandt.com', element);
      console.log(`✅ ${element} extracted successfully!`);
      console.log(`📊 Result keys:`, Object.keys(result.result || {}));
    } catch (error) {
      console.error(`❌ Failed to extract ${element}:`, error.message);
    }
  }
}

/**
 * Example 3: Accessibility analysis
 */
async function accessibilityAnalysis() {
  console.log('\n♿ Example 3: Accessibility Analysis');
  console.log('===================================');
  
  try {
    const result = await dembrandt.analyzeAccessibility('https://dembrandt.com');
    console.log('✅ Accessibility analysis completed!');
    
    if (result.result && result.result.findings) {
      console.log('🔍 Findings:');
      result.result.findings.forEach(finding => {
        console.log(`  - ${finding.type}: ${finding.message}`);
      });
    }
    
    return result;
  } catch (error) {
    console.error('❌ Accessibility analysis failed:', error.message);
    return null;
  }
}

/**
 * Example 4: Different output formats
 */
async function differentFormats() {
  console.log('\n📄 Example 4: Different Output Formats');
  console.log('=====================================');
  
  const formats = [
    { name: 'W3C Design Tokens', format: 'dtcg' },
    { name: 'DESIGN.md', format: 'design-md' },
    { name: 'Tailwind CSS', format: 'tailwind' }
  ];
  
  for (const { name, format } of formats) {
    console.log(`\n📄 Generating ${name}...`);
    try {
      const result = await dembrandt.extract('https://dembrandt.com', { format });
      console.log(`✅ ${name} generated successfully!`);
      console.log(`📊 Output length:`, result.result.rawOutput.length);
    } catch (error) {
      console.error(`❌ Failed to generate ${name}:`, error.message);
    }
  }
}

/**
 * Example 5: Multi-page extraction
 */
async function multiPageExtraction() {
  console.log('\n📄 Example 5: Multi-Page Extraction');
  console.log('====================================');
  
  try {
    const result = await dembrandt.extract('https://dembrandt.com', { 
      crawl: 3,
      format: 'json'
    });
    console.log('✅ Multi-page extraction completed!');
    console.log('📊 Pages analyzed:', result.result.pages || 'Unknown');
    return result;
  } catch (error) {
    console.error('❌ Multi-page extraction failed:', error.message);
    return null;
  }
}

/**
 * Example 6: Check installation and browser setup
 */
async function checkInstallation() {
  console.log('\n🔧 Example 6: Check Installation');
  console.log('===============================');
  
  const check = await dembrandt.checkInstallation();
  if (check.installed) {
    console.log(`✅ Dembrandt is installed (version ${check.version})`);
    
    // Check browser installation
    const browserCheck = await dembrandt.installBrowser();
    if (browserCheck.success) {
      console.log('✅ Browser is ready');
    } else {
      console.log('⚠️ Browser installation in progress or needed:', browserCheck.error);
    }
  } else {
    console.log('❌ Dembrandt is not installed');
    console.log('Error:', check.error);
  }
}

/**
 * Run all examples
 */
async function runAllExamples() {
  console.log('🚀 Dembrandt Skill Examples');
  console.log('============================');
  
  // Check installation first
  await checkInstallation();
  
  // Run examples
  await basicExtraction();
  await extractSpecificElements();
  await accessibilityAnalysis();
  await differentFormats();
  await multiPageExtraction();
  
  console.log('\n🎉 All examples completed!');
}

/**
 * Run specific example
 */
async function runExample(exampleName) {
  console.log(`🚀 Running example: ${exampleName}`);
  
  switch (exampleName) {
    case 'basic':
      await basicExtraction();
      break;
    case 'elements':
      await extractSpecificElements();
      break;
    case 'accessibility':
      await accessibilityAnalysis();
      break;
    case 'formats':
      await differentFormats();
      break;
    case 'multi-page':
      await multiPageExtraction();
      break;
    case 'installation':
      await checkInstallation();
      break;
    default:
      console.error(`Unknown example: ${exampleName}`);
  }
}

// Handle command line arguments
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('Dembrandt Skill Examples');
    console.log('========================');
    console.log('Usage:');
    console.log('  node dembrandt-examples.js                    # Run all examples');
    console.log('  node dembrandt-examples.js basic              # Run basic extraction');
    console.log('  node dembrandt-examples.js elements            # Extract specific elements');
    console.log('  node dembrandt-examples.js accessibility      # Run accessibility analysis');
    console.log('  node dembrandt-examples.js formats            # Try different formats');
    console.log('  node dembrandt-examples.js multi-page        # Multi-page extraction');
    console.log('  node dembrandt-examples.js installation       # Check installation');
  } else {
    const exampleName = args[0];
    runExample(exampleName).catch(console.error);
  }
}

// Export examples
export {
  runAllExamples,
  runExample,
  basicExtraction,
  extractSpecificElements,
  accessibilityAnalysis,
  differentFormats,
  multiPageExtraction,
  checkInstallation
};

// If run directly, show help
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Dembrandt Skill Examples');
  console.log('========================');
  console.log('Usage:');
  console.log('  node dembrandt-examples.js                    # Run all examples');
  console.log('  node dembrandt-examples.js basic              # Run basic extraction');
  console.log('  node dembrandt-examples.js elements            # Extract specific elements');
  console.log('  node dembrandt-examples.js accessibility      # Run accessibility analysis');
  console.log('  node dembrandt-examples.js formats            # Try different formats');
  console.log('  node dembrandt-examples.js multi-page        # Multi-page extraction');
  console.log('  node dembrandt-examples.js installation       # Check installation');
}