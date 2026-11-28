#!/usr/bin/env node

/**
 * Quick Dembrandt Interface
 * 
 * Simple interface to quickly extract design systems from websites
 */

import DembrandtSkill from './dembrandt-skill.js';

// Create skill instance
const dembrandt = new DembrandtSkill();

// Quick extraction function
async function quickExtract(url, options = {}) {
  console.log(`🔍 Extracting design system from: ${url}`);
  
  try {
    const result = await dembrandt.extract(url, options);
    
    if (result.success) {
      console.log('✅ Extraction successful!');
      
      if (options.format === 'json') {
        console.log('\n📊 Design System Summary:');
        const data = result.result;
        
        if (data.colors) {
          console.log(`🎨 Colors: ${data.colors.length} detected`);
          console.log(`  Primary: ${data.colors.find(c => c.role === 'primary')?.value || 'Not specified'}`);
        }
        
        if (data.typography) {
          console.log(`📝 Typography: ${data.typography.length} font families`);
          console.log(`  Body: ${data.typography.find(t => t.category === 'body')?.font || 'Not specified'}`);
        }
        
        if (data.spacing) {
          console.log(`📏 Spacing: ${data.spacing.length} scales`);
          console.log(`  Base: ${data.spacing[0]?.value || 'Not specified'}px`);
        }
        
        if (data.components) {
          console.log(`🧩 Components: ${data.components.length} types`);
          console.log(`  Buttons: ${data.components.find(c => c.type === 'button') ? 'Yes' : 'No'}`);
          console.log(`  Inputs: ${data.components.find(c => c.type === 'input') ? 'Yes' : 'No'}`);
        }
      } else {
        console.log('\n📄 Output generated successfully!');
        console.log(`Format: ${options.format || 'default'}`);
      }
      
      return result;
    } else {
      console.error('❌ Extraction failed:', result.error);
      return result;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    return { success: false, error: error.message };
  }
}

// Quick color extraction
async function quickColors(url) {
  console.log(`🎨 Extracting colors from: ${url}`);
  return await dembrandt.extractElement(url, 'colors');
}

// Quick typography extraction
async function quickTypography(url) {
  console.log(`📝 Extracting typography from: ${url}`);
  return await dembrandt.extractElement(url, 'typography');
}

// Quick accessibility check
async function quickAccessibility(url) {
  console.log(`♿ Checking accessibility for: ${url}`);
  return await dembrandt.analyzeAccessibility(url);
}

// Command line interface
function cli() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('Quick Dembrandt Interface');
    console.log('==========================');
    console.log('');
    console.log('Usage:');
    console.log('  node dembrandt-quick.js <url> [options]');
    console.log('');
    console.log('Examples:');
    console.log('  node dembrandt-quick.js https://example.com');
    console.log('  node dembrandt-quick.js https://example.com --colors');
    console.log('  node dembrandt-quick.js https://example.com --typography');
    console.log('  node dembrandt-quick.js https://example.com --accessibility');
    console.log('');
    console.log('Options:');
    console.log('  --colors         Extract only colors');
    console.log('  --typography     Extract only typography');
    console.log('  --accessibility  Run accessibility analysis');
    console.log('  --json           Output in JSON format');
    console.log('  --dtcg          Output in W3C design tokens format');
    console.log('  --tailwind      Output in Tailwind CSS format');
    console.log('  --shadcn        Output in shadcn/ui theme format');
    console.log('  --crawl <num>   Extract from multiple pages');
    console.log('  --dark-mode     Extract dark theme');
    console.log('  --mobile        Extract mobile view');
    return;
  }
  
  const url = args[0];
  const options = {};
  
  // Parse options
  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    
    switch (arg) {
      case '--colors':
        quickExtract(url, { element: 'colors' });
        return;
      case '--typography':
        quickExtract(url, { element: 'typography' });
        return;
      case '--accessibility':
        quickAccessibility(url);
        return;
      case '--json':
        options.format = 'json';
        break;
      case '--dtcg':
        options.format = 'dtcg';
        break;
      case '--tailwind':
        options.format = 'tailwind';
        break;
      case '--shadcn':
        options.format = 'shadcn';
        break;
      case '--dark-mode':
        options.darkMode = true;
        break;
      case '--mobile':
        options.mobile = true;
        break;
      case '--crawl':
        if (i + 1 < args.length) {
          options.crawl = parseInt(args[i + 1]);
          i++;
        }
        break;
      default:
        console.log(`Unknown option: ${arg}`);
        return;
    }
  }
  
  // Run extraction
  quickExtract(url, options);
}

// Export functions
export {
  quickExtract,
  quickColors,
  quickTypography,
  quickAccessibility,
  cli
};

// Run CLI if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  cli();
}