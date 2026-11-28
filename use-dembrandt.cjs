#!/usr/bin/env node

/**
 * Simple Dembrandt Wrapper for Current Environment
 * 
 * This file provides functions to use Dembrandt directly in this environment
 * without needing to import modules.
 */

const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

/**
 * Check if Dembrandt is installed
 */
async function checkDembrandtInstallation() {
  try {
    const { stdout } = await execAsync('dembrandt --version');
    const version = stdout.trim();
    return { installed: true, version };
  } catch (error) {
    return { installed: false, error: error.message };
  }
}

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
    crawl = false,
    sitemap = false,
    wcag = false,
    slow = false,
    saveOutput = false,
    screenshot = null,
    compare = null,
    colorsOnly = false,
    typographyOnly = false
  } = options;

  // Validate URL
  if (!url || !url.startsWith('http')) {
    throw new Error('Invalid URL provided. Must start with http:// or https://');
  }

  // Build command
  let command = `dembrandt "${url}"`;
  
  // Add flags based on options
  if (format && format !== 'json-only') {
    command += ` --${format}`;
  }
  
  if (mobile) command += ' --mobile';
  if (darkMode) command += ' --dark-mode';
  if (crawl) command += ' --crawl';
  if (sitemap) command += ' --sitemap';
  if (wcag) command += ' --wcag';
  if (slow) command += ' --slow';
  if (saveOutput) command += ' --save-output';
  if (screenshot) command += ` --screenshot "${screenshot}"`;
  if (compare) command += ` --compare "${compare}"`;

  try {
    // Execute the command
    const { stdout, stderr } = await execAsync(command, {
      timeout: 300000, // 5 minutes timeout
      maxBuffer: 10 * 1024 * 1024 // 10MB buffer
    });

    // Parse JSON if format is json-only
    let result;
    if (format === 'json-only') {
      try {
        // Use sed to extract JSON part between { and }
        const { stdout: jsonOutput } = await execAsync(`echo '${stdout.replace(/'/g, "'\\''")}' | sed -n '/^{/,/}$/p'`);
        
        if (jsonOutput && jsonOutput.trim().startsWith('{')) {
          result = JSON.parse(jsonOutput);
        } else {
          result = { rawOutput: stdout, error: 'No JSON found in output' };
        }
      } catch (parseError) {
        result = { rawOutput: stdout, error: parseError.message };
      }
    } else {
      result = { rawOutput: stdout, stderr };
    }

    return {
      success: true,
      url,
      format,
      result,
      stderr: stderr || null
    };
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
 * Extract specific design elements
 * @param {string} url - The URL to extract from
 * @param {string} type - Type of design element
 */
async function extractDesignElement(url, type) {
  const typeMap = {
    'colors': 'colors',
    'typography': 'typography',
    'spacing': 'spacing',
    'borders': 'borders',
    'shadows': 'shadows',
    'components': 'components',
    'breakpoints': 'breakpoints',
    'motion': 'motion',
    'gradients': 'gradients'
  };

  if (!typeMap[type]) {
    throw new Error(`Unsupported element type: ${type}. Supported types: ${Object.keys(typeMap).join(', ')}`);
  }

  // For specific elements, we use json-only format and filter the result
  const result = await extractDesignSystem(url, { format: 'json-only' });
  
  if (result.success && result.result) {
    const element = result.result[typeMap[type]];
    return {
      success: true,
      url,
      type,
      element,
      fullResult: result.result
    };
  } else {
    return {
      success: false,
      url,
      type,
      error: result.error,
      fullResult: null
    };
  }
}

/**
 * Run accessibility analysis
 * @param {string} url - The URL to analyze
 */
async function analyzeAccessibility(url) {
  return await extractDesignSystem(url, { 
    format: 'json-only',
    wcag: true 
  });
}

/**
 * Generate a brand guide
 * @param {string} url - The URL to generate guide for
 */
async function generateBrandGuide(url) {
  return await extractDesignSystem(url, { 
    format: 'brand-guide' 
  });
}

/**
 * Check design drift against a baseline
 * @param {string} url - The URL to check
 * @param {string} baseline - Path to baseline file
 */
async function checkDesignDrift(url, baseline) {
  return await extractDesignSystem(url, { 
    format: 'json-only',
    compare: baseline 
  });
}

// Export functions for use
module.exports = {
  checkDembrandtInstallation,
  extractDesignSystem,
  extractDesignElement,
  analyzeAccessibility,
  generateBrandGuide,
  checkDesignDrift
};

// If run directly, show usage
if (require.main === module) {
  console.log('Dembrandt Wrapper for Current Environment');
  console.log('==========================================');
  console.log('');
  console.log('Usage:');
  console.log('  node use-dembrandt.js                           # Check installation');
  console.log('  node use-dembrandt.js extract <url>              # Extract design system');
  console.log('  node use-dembrandt.js colors <url>              # Extract colors only');
  console.log('  node use-dembrandt.js typography <url>          # Extract typography only');
  console.log('  node use-dembrandt.js accessibility <url>       # Run accessibility analysis');
  console.log('  node use-dembrandt.js brand-guide <url>          # Generate brand guide');
  console.log('  node use-dembrandt.js drift <url> <baseline>    # Check design drift');
  console.log('');
  
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    // Check installation by default
    checkDembrandtInstallation().then(result => {
      if (result.installed) {
        console.log(`✅ Dembrandt is installed (version ${result.version})`);
      } else {
        console.log(`❌ Dembrandt is not installed: ${result.error}`);
      }
    });
  } else {
    const command = args[0];
    const url = args[1];
    const baseline = args[2];
    
    switch (command) {
      case 'extract':
        if (!url) {
          console.log('Error: URL is required for extract command');
        } else {
          extractDesignSystem(url).then(console.log);
        }
        break;
      case 'colors':
        if (!url) {
          console.log('Error: URL is required for colors command');
        } else {
          extractDesignElement(url, 'colors').then(console.log);
        }
        break;
      case 'typography':
        if (!url) {
          console.log('Error: URL is required for typography command');
        } else {
          extractDesignElement(url, 'typography').then(console.log);
        }
        break;
      case 'accessibility':
        if (!url) {
          console.log('Error: URL is required for accessibility command');
        } else {
          analyzeAccessibility(url).then(console.log);
        }
        break;
      case 'brand-guide':
        if (!url) {
          console.log('Error: URL is required for brand-guide command');
        } else {
          generateBrandGuide(url).then(console.log);
        }
        break;
      case 'drift':
        if (!url || !baseline) {
          console.log('Error: URL and baseline file are required for drift command');
        } else {
          checkDesignDrift(url, baseline).then(console.log);
        }
        break;
      default:
        console.log(`Unknown command: ${command}`);
    }
  }
}