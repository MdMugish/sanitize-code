# Getting Started

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [package.json](file://package.json)
- [sanitize-code.js](file://sanitize-code.js)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Prerequisites](#prerequisites)
3. [Installation](#installation)
4. [Quick Start](#quick-start)
5. [Basic Usage](#basic-usage)
6. [Safety Recommendations](#safety-recommendations)
7. [Next Steps](#next-steps)
8. [Troubleshooting](#troubleshooting)

## Introduction
Universal Code Sanitizer is an intelligent secret detection and sanitization tool designed to help you find and remove hardcoded secrets from any codebase. It automatically scans your project for sensitive information such as API keys, passwords, tokens, and credentials, then replaces them with environment variable references through an interactive CLI experience.

The tool features a sophisticated four-phase detection engine that identifies secrets using known patterns, context analysis, entropy detection, and sensitive file identification. It supports over 150 detection patterns across cloud providers, payment systems, communication platforms, AI services, databases, authentication systems, and more.

## Prerequisites
Before using Universal Code Sanitizer, ensure you have the following prerequisites:

- **Node.js**: The tool requires Node.js version 14.0.0 or higher. Verify your Node.js version by running:
  ```
  node --version
  ```

- **Basic Understanding of Environment Variables**: You should be familiar with how environment variables work in your operating system and how to set them in development environments.

- **Understanding of .env Files**: The tool generates environment variable lists that you'll need to add to your project's .env file for local development.

- **Version Control Knowledge**: While not mandatory, having familiarity with Git is highly recommended for backing up your code before running the sanitizer.

## Installation
There are two primary ways to install Universal Code Sanitizer:

### Option 1: Using npm (Recommended)
Install globally using npm:
```
npm install -g universal-code-sanitizer
```

Or install locally within your project:
```
npm install universal-code-sanitizer
```

### Option 2: Direct Download
1. Clone the repository:
   ```
   git clone https://github.com/yourusername/code-sanitizer.git
   cd code-sanitizer
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Make the script executable:
   ```
   chmod +x sanitize-code.js
   ```

## Quick Start
Get started quickly with these essential commands:

### Basic Interactive Scan
```
node sanitize-code.js /path/to/your/project
```

### Dry Run (Safe Preview)
```
node sanitize-code.js /path/to/your/project --dry-run
```

### Auto Mode (Automatic Replacement)
```
node sanitize-code.js /path/to/your/project --auto
```

### Aggressive Mode (More Thorough Detection)
```
node sanitize-code.js /path/to/your/project --aggressive
```

## Basic Usage
Universal Code Sanitizer operates through several modes and options:

### Interactive Mode (Default)
The default mode provides an interactive experience where you can review findings before making changes:
```
node sanitize-code.js ./my-project
```

### Available Commands in Interactive Mode
- `replace all` - Replace all detected secrets
- `replace 1,3,5-10` - Replace specific items (supports ranges)
- `ignore 2,4,6-8` - Replace all except specified items
- `preview 5` - Show full context for item #5
- `list` - Show findings table again
- `quit` - Exit without making changes

### Command-Line Options
| Option | Description | Example |
|--------|-------------|---------|
| `--interactive` | Interactive mode (default) | `node sanitize-code.js ./project --interactive` |
| `--auto` | Auto mode - replace all without asking | `node sanitize-code.js ./project --auto` |
| `--aggressive` | Enable aggressive mode (catches more, may have false positives) | `node sanitize-code.js ./project --aggressive` |
| `--dry-run` | Show what would be replaced without making changes | `node sanitize-code.js ./project --dry-run` |
| `--include-all` | Process ALL text files (slower but thorough) | `node sanitize-code.js ./project --include-all` |
| `--verbose` | Show detailed logs of each file being processed | `node sanitize-code.js ./project --verbose` |
| `--timeout=N` | Set timeout per file in seconds (default: 5) | `node sanitize-code.js ./project --timeout=10` |

## Safety Recommendations
Universal Code Sanitizer includes several built-in safety features, but it's crucial to follow these best practices:

### Essential Safety Measures
1. **Always Commit Your Code First**: Before running the sanitizer, ensure your code is committed to version control:
   ```
   git add .
   git commit -m "Before sanitization backup"
   ```

2. **Use Dry Run Mode First**: Test the sanitizer on unfamiliar codebases using:
   ```
   node sanitize-code.js ./project --dry-run
   ```

3. **Review Findings Carefully**: In interactive mode, always review the findings table before confirming any replacements.

4. **Check Sensitive Files Manually**: The tool flags sensitive files (like .env, .pem, credentials.json) for manual review - they are not processed automatically.

5. **Test After Sanitization**: Verify that your application still works correctly after the sanitizer has made replacements.

### Built-in Safety Features
- **Interactive Confirmation**: Review all findings before any changes are made
- **Dry Run Mode**: Preview changes without modifying files
- **Backup Recommendation**: Prominent warnings to commit to git before running
- **Sensitive File Protection**: .env and key files are flagged, not modified
- **Timeout Protection**: Skips files that take too long to process
- **Binary File Detection**: Automatically skips binary files
- **Word Boundary Matching**: Prevents false positives (e.g., "iv" in "Five" won't match)

## Next Steps
After successfully running Universal Code Sanitizer, follow these next steps:

### 1. Add Environment Variables
The tool generates a list of required environment variables. Add them to your .env file:
```
# Add these to your .env file
STRIPE_SECRET_KEY=your_value_here
MONGODB_URI=your_value_here
JWT_SECRET=your_value_here
GITHUB_TOKEN=your_value_here
```

### 2. Test Your Application
Verify that your application still functions correctly with the new environment variables:
```
npm test
# or your project's testing command
```

### 3. Review the Generated Reports
Check the sanitization-report.json file in your project directory for detailed findings and statistics.

### 4. Advanced Usage
Explore additional options for specialized scenarios:
- **Large Projects**: Use `--timeout=10` for projects with very large files
- **Thorough Scanning**: Use `--include-all` to process all text files
- **Performance Tuning**: Use `--verbose` for detailed logging during development

### 5. Integration with CI/CD
Consider adding the sanitizer to your continuous integration pipeline to automatically detect secrets in pull requests:
```
# Add to your CI configuration
node sanitize-code.js ./ --dry-run
```

## Troubleshooting
Common issues and their solutions:

### Node.js Version Issues
**Problem**: Error about unsupported Node.js version
**Solution**: Upgrade to Node.js 14.0.0 or higher
```
node --version
# Should return 14.0.0 or higher
```

### Permission Errors
**Problem**: Cannot modify files or write reports
**Solution**: Check file permissions and ensure you have write access to the target directory

### Large File Processing
**Problem**: Scanning takes too long or gets stuck
**Solution**: Increase the timeout setting
```
node sanitize-code.js ./project --timeout=10
```

### Memory Issues
**Problem**: Out of memory errors on very large projects
**Solution**: Use aggressive mode to reduce false positives, or split your project into smaller chunks

### False Positives
**Problem**: Legitimate code being flagged as secrets
**Solution**: Use interactive mode to review and ignore specific findings, or use `--aggressive` mode for more precise detection

### Backup Recovery
**Problem**: Need to revert changes
**Solution**: Use your version control system to restore from the backup you created before running the sanitizer
```
git checkout HEAD~1  # Restore previous commit
```

The Universal Code Sanitizer provides a comprehensive solution for secure code management, combining powerful detection capabilities with user-friendly controls and robust safety measures. By following the guidelines above, you can effectively identify and remove hardcoded secrets from your codebase while maintaining the integrity and security of your development workflow.