#!/usr/bin/env node

/**
 * Dembrandt Skill - Extract design systems from websites
 * 
 * This skill provides a wrapper around the dembrandt CLI tool to make it
 * easily callable from within this environment.
 */

import { exec } from 'child_process';
import { promisify } from 'util';
const execAsync = promisify(exec);

class DembrandtSkill {
  constructor() {
    this.name = 'dembrandt';
    this.description = 'Extract design systems from websites using dembrandt CLI';
    this.version = '1.0.0';
  }

  /**
   * Check if dembrandt is installed and available
   */
  async checkInstallation() {
    try {
      const { stdout } = await execAsync('dembrandt --version');
      const version = stdout.trim();
      return { installed: true, version };
    } catch (error) {
      return { installed: false, error: error.message };
    }
  }

  /**
   * Install browser if needed
   */
  async installBrowser() {
    try {
      await execAsync('dembrandt install-browser');
      return { success: true, message: 'Browser installation completed' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Extract design system from a URL
   * @param {string} url - The URL to extract design system from
   * @param {Object} options - Extraction options
   */
  async extract(url, options = {}) {
    const {
      format = 'json', // json, dtcg, design-md, tailwind, shadcn, html, brand-guide
      pages = 1,
      crawl = false,
      sitemap = false,
      darkMode = false,
      mobile = false,
      wcag = false,
      compare = null,
      saveOutput = false,
      screenshot = null,
      colorFormat = 'hex',
      slow = false,
      browser = 'chromium',
      noSandbox = false,
      cookie = null,
      cookieFile = null,
      basicAuth = null,
      header = null,
      userAgent = null,
      locale = null,
      timezone = null,
      acceptLanguage = null,
      screenSize = null,
      stealth = false,
      key = null
    } = options;

    // Validate URL
    if (!url || !url.startsWith('http')) {
      throw new Error('Invalid URL provided. Must start with http:// or https://');
    }

    // Build command
    let command = `dembrandt "${url}"`;
    
    // Add flags based on options
    if (format && format !== 'json') {
      command += ` --${format}`;
    }
    
    if (crawl) {
      command += ` --crawl ${pages}`;
    } else if (sitemap) {
      command += ' --sitemap';
    } else if (pages > 1) {
      command += ` --crawl ${pages}`;
    }
    
    if (darkMode) command += ' --dark-mode';
    if (mobile) command += ' --mobile';
    if (wcag) command += ' --wcag';
    if (compare) command += ` --compare "${compare}"`;
    if (saveOutput) command += ' --save-output';
    if (screenshot) command += ` --screenshot "${screenshot}"`;
    if (colorFormat && colorFormat !== 'hex') command += ` --color-format ${colorFormat}`;
    if (slow) command += ' --slow';
    if (browser && browser !== 'chromium') command += ` --browser ${browser}`;
    if (noSandbox) command += ' --no-sandbox';
    
    // Authentication options
    if (cookie) command += ` --cookie "${cookie}"`;
    if (cookieFile) command += ` --cookie-file "${cookieFile}"`;
    if (basicAuth) command += ` --basic-auth "${basicAuth}"`;
    if (header) command += ` --header "${header}"`;
    if (userAgent) command += ` --user-agent "${userAgent}"`;
    if (locale) command += ` --locale "${locale}"`;
    if (timezone) command += ` --timezone "${timezone}"`;
    if (acceptLanguage) command += ` --accept-language "${acceptLanguage}"`;
    if (screenSize) command += ` --screen-size "${screenSize}"`;
    if (stealth) command += ' --stealth';
    if (key) command += ` --key "${key}"`;

    try {
      // Execute the command
      const { stdout, stderr } = await execAsync(command, {
        timeout: 300000, // 5 minutes timeout
        maxBuffer: 10 * 1024 * 1024 // 10MB buffer
      });

      // Parse JSON if format is json
      let result;
      if (format === 'json') {
        try {
          result = JSON.parse(stdout);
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
   * @param {string} type - Type of design element (colors, typography, spacing, etc.)
   */
  async extractElement(url, type) {
    const typeMap = {
      'colors': { flag: '--json-only', element: 'colors' },
      'typography': { flag: '--json-only', element: 'typography' },
      'spacing': { flag: '--json-only', element: 'spacing' },
      'borders': { flag: '--json-only', element: 'borders' },
      'shadows': { flag: '--json-only', element: 'shadows' },
      'components': { flag: '--json-only', element: 'components' },
      'breakpoints': { flag: '--json-only', element: 'breakpoints' },
      'motion': { flag: '--json-only', element: 'motion' }
    };

    if (!typeMap[type]) {
      throw new Error(`Unsupported element type: ${type}. Supported types: ${Object.keys(typeMap).join(', ')}`);
    }

    const options = {
      format: 'json',
      [typeMap[type].flag]: true
    };

    return await this.extract(url, options);
  }

  /**
   * Check design drift against a baseline
   * @param {string} url - The URL to check
   * @param {string} baseline - Path to baseline file
   */
  async checkDrift(url, baseline) {
    const options = {
      format: 'json',
      compare: baseline
    };

    return await this.extract(url, options);
  }

  /**
   * Generate a brand guide
   * @param {string} url - The URL to generate guide for
   */
  async generateBrandGuide(url) {
    const options = {
      format: 'brand-guide'
    };

    return await this.extract(url, options);
  }

  /**
   * Run accessibility analysis
   * @param {string} url - The URL to analyze
   */
  async analyzeAccessibility(url) {
    const options = {
      format: 'json',
      wcag: true
    };

    return await this.extract(url, options);
  }

  /**
   * Get help information
   */
  getHelp() {
    return {
      name: this.name,
      description: this.description,
      version: this.version,
      methods: {
        checkInstallation: 'Check if dembrandt is installed',
        installBrowser: 'Install browser for dembrandt',
        extract: 'Extract complete design system from a URL',
        extractElement: 'Extract specific design elements (colors, typography, etc.)',
        checkDrift: 'Check design drift against a baseline',
        generateBrandGuide: 'Generate brand guide PDF',
        analyzeAccessibility: 'Run WCAG accessibility analysis'
      },
      examples: [
        'dembrandtSkill.extract("https://example.com")',
        'dembrandtSkill.extractElement("https://example.com", "colors")',
        'dembrandtSkill.checkDrift("https://example.com", "./baseline.json")',
        'dembrandtSkill.analyzeAccessibility("https://example.com")'
      ]
    };
  }
}

// Export for use as a module
export default DembrandtSkill;

// Create global instance for direct use
const dembrandtSkill = new DembrandtSkill();

// Make it available globally
if (typeof globalThis !== 'undefined') {
  globalThis.dembrandtSkill = dembrandtSkill;
}

// If run directly, show help
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Dembrandt Skill - Use dembrandtSkill.help() for usage information');
}