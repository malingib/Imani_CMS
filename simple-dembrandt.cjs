#!/usr/bin/env node

/**
 * Simple Dembrandt Wrapper
 * 
 * A simple wrapper to use Dembrandt directly in this environment
 */

const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

/**
 * Extract design system from a URL
 * @param {string} url - The URL to extract from
 * @param {Object} options - Extraction options
 */
async function extractDesignSystem(url, options = {}) {
  const {
    format = 'json-only', // json-only, dtcg, design-md, tailwind, shadcn, html, brand-guide
    mobile = false,
    darkMode = false,
    wcag = false
  } = options;

  // Validate URL
  if (!url || !url.startsWith('http')) {
    throw new Error('Invalid URL provided. Must start with http:// or https://');
  }

  // Build command
  let command = `dembrandt "${url}" --json-only`;
  
  // Add flags based on options
  if (mobile) command += ' --mobile';
  if (darkMode) command += ' --dark-mode';
  if (wcag) command += ' --wcag';

  try {
    // Execute the command
    const { stdout } = await execAsync(command, {
      timeout: 300000 // 5 minutes timeout
    });

    // Extract JSON from output
    const jsonMatch = stdout.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      return {
        success: true,
        url,
        format,
        result
      };
    } else {
      return {
        success: false,
        url,
        error: 'No JSON found in output',
        rawOutput: stdout
      };
    }
  } catch (error) {
    return {
      success: false,
      url,
      error: error.message,
      stderr: error.stderr || null
    };
  }
}

/**
 * Extract colors only
 * @param {string} url - The URL to extract from
 */
async function extractColors(url) {
  const result = await extractDesignSystem(url);
  if (result.success && result.result.colors) {
    return {
      success: true,
      url,
      colors: result.result.colors
    };
  } else {
    return {
      success: false,
      url,
      error: result.error || 'No colors found'
    };
  }
}

/**
 * Extract typography only
 * @param {string} url - The URL to extract from
 */
async function extractTypography(url) {
  const result = await extractDesignSystem(url);
  if (result.success && result.result.typography) {
    return {
      success: true,
      url,
      typography: result.result.typography
    };
  } else {
    return {
      success: false,
      url,
      error: result.error || 'No typography found'
    };
  }
}

/**
 * Run accessibility analysis
 * @param {string} url - The URL to analyze
 */
async function analyzeAccessibility(url) {
  return await extractDesignSystem(url, { wcag: true });
}

// Export functions
module.exports = {
  extractDesignSystem,
  extractColors,
  extractTypography,
  analyzeAccessibility
};

// Command line interface
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('Simple Dembrandt Wrapper');
    console.log('========================');
    console.log('Usage:');
    console.log('  node simple-dembrandt.js <url>                    # Extract design system');
    console.log('  node simple-dembrandt.js colors <url>              # Extract colors only');
    console.log('  node simple-dembrandt.js typography <url>          # Extract typography only');
    console.log('  node simple-dembrandt.js accessibility <url>       # Run accessibility analysis');
    process.exit(0);
  }
  
  let command = 'extract'; // default command
  let url = '';
  
  if (args.length >= 1) {
    if (['colors', 'typography', 'accessibility'].includes(args[0])) {
      command = args[0];
      url = args[1];
    } else {
      url = args[0];
    }
  }
  
  if (!url) {
    console.log('Error: URL is required');
    process.exit(1);
  }
  
  switch (command) {
    case 'colors':
      extractColors(url).then(result => {
        console.log(JSON.stringify(result, null, 2));
      }).catch(console.error);
      break;
    case 'typography':
      extractTypography(url).then(result => {
        console.log(JSON.stringify(result, null, 2));
      }).catch(console.error);
      break;
    case 'accessibility':
      analyzeAccessibility(url).then(result => {
        console.log(JSON.stringify(result, null, 2));
      }).catch(console.error);
      break;
    default:
      extractDesignSystem(url).then(result => {
        console.log(JSON.stringify(result, null, 2));
      }).catch(console.error);
  }
}