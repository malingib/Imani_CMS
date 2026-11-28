# Agent Instructions

- Always use the `graphify` skill for codebase, architecture, research, dependency, documentation, or cross-file understanding tasks. Prefer existing `graphify-out/graph.json` and `graphify-out/GRAPH_REPORT.md` before broad manual exploration. Rebuild or update the graph with `/graphify` when the graph is missing, stale, or the task needs fresh relationships.
- Always use caveman skills and caveman-style compression by default for reviews, commits, summaries, memory compression, and other tasks where a caveman skill applies. Keep output terse and high-signal unless the user asks for normal prose or says `stop caveman`.
- Do not overwrite or clean up `graphify-out/` artifacts unless the task specifically requires a graph refresh or cleanup.


Today's date: Thu Nov 26 2026

Here is some useful information about the environment you are running in:
<env>
  Working directory: /home/malingi/Projects/First/imani-cms
  Workspace root folder: /home/malingi/Projects/First/imani-cms
  Is directory a git repo: yes
  Platform: linux
  Prefer /tmp/opencode over generic system temporary directories such as /tmp; it is pre-created and approved for external access.
</env>

## Dembrandt Skill Integration

The Dembrandt skill has been integrated into this environment and can be used to extract design systems from websites. Here's how to use it:

### Quick Start

```javascript
// Load the Dembrandt skill
const dembrandt = require('./dembrandt-skill');

// Extract a complete design system
const result = await dembrandt.extract('https://example.com');

// Extract specific elements
const colors = await dembrandt.extractElement('https://example.com', 'colors');
const typography = await dembrandt.extractElement('https://example.com', 'typography');

// Run accessibility analysis
const accessibility = await dembrandt.analyzeAccessibility('https://example.com');

// Check design drift
const drift = await dembrandt.checkDrift('https://example.com', './baseline.json');
```

### Available Methods

- `dembrandt.checkInstallation()` - Check if dembrandt is installed
- `dembrandt.installBrowser()` - Install browser for dembrandt
- `dembrandt.extract(url, options)` - Extract complete design system
- `dembrandt.extractElement(url, type)` - Extract specific elements
- `dembrandt.checkDrift(url, baseline)` - Check design drift
- `dembrandt.generateBrandGuide(url)` - Generate brand guide PDF
- `dembrandt.analyzeAccessibility(url)` - Run accessibility analysis

### Quick Interface

Use the quick interface for simple extractions:

```bash
# Basic extraction
node dembrandt-quick.js https://example.com

# Extract colors only
node dembrandt-quick.js https://example.com --colors

# Extract typography only
node dembrandt-quick.js https://example.com --typography

# Run accessibility analysis
node dembrandt-quick.js https://example.com --accessibility

# Different formats
node dembrandt-quick.js https://example.com --json
node dembrandt-quick.js https://example.com --dtcg
node dembrandt-quick.js https://example.com --tailwind
node dembrandt-quick.js https://example.com --shadcn
```

### Examples

Run the examples to see the skill in action:

```bash
# Run all examples
node dembrandt-examples.js

# Run specific examples
node dembrandt-examples.js basic
node dembrandt-examples.js elements
node dembrandt-examples.js accessibility
node dembrandt-examples.js formats
node dembrandt-examples.js multi-page
```

### Testing

Run the test suite to verify the skill is working:

```bash
node dembrandt-test.js
```

### Integration with AI Agents

The Dembrandt skill can be integrated with AI coding assistants through MCP:

```json
{
  "mcpServers": {
    "dembrandt": {
      "command": "npx",
      "args": ["-y", "dembrandt", "mcp"]
    }
  }
}
```

This allows AI agents to call Dembrandt tools directly for design system extraction and analysis.