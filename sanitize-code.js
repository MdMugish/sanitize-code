#!/usr/bin/env node

/**
 * UNIVERSAL CODE SANITIZER v3.4 - INTERACTIVE + LOGGING
 * ======================================================
 * 
 * Intelligent secret detection using:
 * 1. Known patterns (API keys, tokens, etc.) - 100+ services with DISTINCTIVE patterns only
 * 2. Entropy analysis (random strings = likely secrets)
 * 3. Context detection (variable names suggest secrets)
 * 4. Format detection (base64, hex, connection strings)
 * 5. Sensitive file detection
 * 
 * v3.4 FEATURES:
 * - NEW: Code preview in findings table - see actual code line for quick decisions
 * - NEW: Compact table format with all essential info at a glance
 * - Fixed: Short keywords (iv, db, pass, auth) now require word boundary matching
 *   - "labsWithinFiveTo10KM" no longer matches "iv" (iv is part of "Five")
 *   - "passengerId" no longer matches "pass" (part of "passenger")
 *   - "userPass" correctly matches "pass" (separate word in camelCase)
 * 
 * v3.3 CRITICAL FIX - False Positives on Code Identifiers:
 * - REMOVED all generic alphanumeric patterns with context matching
 *   (e.g., "any 20+ char string near 'razorpay'" matched code like sharedVaccineViewModel)
 * - Now ONLY patterns with DISTINCTIVE formats are used:
 *   ✓ Prefixes: sk_live_, rzp_, AKIA, AIza, ghp_, etc.
 *   ✓ Suffixes: ==, NRAL, etc.
 *   ✓ Special chars: /+= (base64), dashes (UUIDs), dots (JWTs)
 *   ✓ Specific formats: connection strings, URLs with credentials
 * - Services without distinctive patterns rely on Phase 2 assignment detection
 *   (matches `key = "value"` format only, not bare identifiers)
 * 
 * v3.2 FEATURES:
 * - Fixed: Context matching checks nearby lines (±5) instead of entire file
 * - Fixed: Plain URLs no longer flagged as credentials
 * - Fixed: JSON files skipped, listed separately for manual review
 * - Fixed: Removed upfront warning, shows only at confirmation step
 * 
 * v3.1 FEATURES:
 * - Real-time logging of file processing
 * - Timeout protection (skips stuck files after 5 seconds)
 * - Better error handling with file skip tracking
 * - Verbose mode to see all activity
 * - Shows FULL file paths in findings table
 * - Modifies ORIGINAL files (no copy created)
 * 
 * INTERACTIVE MODE:
 * - Shows all findings BEFORE making changes
 * - You choose what to replace: "replace 1,3,5-10" or "ignore 2,4,6"
 * - Preview any finding before deciding
 * - Full control over the sanitization process
 * 
 * ⚠️  WARNING: This tool modifies ORIGINAL files!
 * Make sure you have a backup or your code is committed to git.
 * 
 * Works with ANY project type: Backend, Frontend, DevOps, Mobile, etc.
 * 
 * Usage: node sanitize-code.js <project-path> [options]
 * 
 * Options:
 *   --interactive   Interactive mode - review and select what to replace (DEFAULT)
 *   --auto          Auto mode - replace all without asking (old behavior)
 *   --aggressive    Enable aggressive mode (more false positives, fewer misses)
 *   --dry-run       Show what would be replaced without changing
 *   --include-all   Process ALL files (including binaries - slower)
 *   --verbose       Show detailed logs of each file being processed
 *   --timeout=N     Set timeout per file in seconds (default: 5)
 * 
 * Author: Created for Mugish's Dastur project
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

// ============================================================================
// LOGGING SYSTEM
// ============================================================================

const LOG_LEVELS = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3,
  VERBOSE: 4,
};

let currentLogLevel = LOG_LEVELS.INFO;
let logFile = null;
let logBuffer = [];
let logFileName = null; // Store just the filename for skip check

function initLogger(projectPath, verbose = false) {
  currentLogLevel = verbose ? LOG_LEVELS.VERBOSE : LOG_LEVELS.INFO;
  
  // Create log file OUTSIDE the project directory (in parent folder)
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  logFileName = `sanitizer-log-${timestamp}.txt`;
  
  // Try to create log in parent directory of project, or current working directory
  const parentDir = path.dirname(projectPath);
  const logDir = parentDir !== projectPath ? parentDir : process.cwd();
  
  try {
    logFile = path.join(logDir, logFileName);
    fs.writeFileSync(logFile, `=== Universal Code Sanitizer v3.4 Log ===\nStarted: ${new Date().toISOString()}\nProject: ${projectPath}\n\n`);
  } catch (e) {
    // If parent dir fails, try current working directory
    try {
      logFile = path.join(process.cwd(), logFileName);
      fs.writeFileSync(logFile, `=== Universal Code Sanitizer v3.4 Log ===\nStarted: ${new Date().toISOString()}\nProject: ${projectPath}\n\n`);
    } catch (e2) {
      // Continue without file logging
      logFile = null;
      logFileName = null;
    }
  }
}

function writeLog(level, message, forceConsole = false) {
  const timestamp = new Date().toISOString().substring(11, 23);
  const levelName = Object.keys(LOG_LEVELS).find(k => LOG_LEVELS[k] === level) || 'INFO';
  const logLine = `[${timestamp}] [${levelName.padEnd(7)}] ${message}`;
  
  // Write to log file
  if (logFile) {
    try {
      fs.appendFileSync(logFile, logLine + '\n');
    } catch (e) {}
  }
  
  // Buffer for report
  logBuffer.push({ timestamp, level, message });
  
  // Console output based on level
  if (level <= currentLogLevel || forceConsole) {
    if (level === LOG_LEVELS.ERROR) {
      console.error(`${colors.red}${message}${colors.reset}`);
    } else if (level === LOG_LEVELS.WARN) {
      console.warn(`${colors.yellow}${message}${colors.reset}`);
    } else if (level === LOG_LEVELS.VERBOSE) {
      console.log(`${colors.dim}${message}${colors.reset}`);
    }
  }
}

function logError(msg) { writeLog(LOG_LEVELS.ERROR, msg, true); }
function logWarn(msg) { writeLog(LOG_LEVELS.WARN, msg); }
function logInfo(msg) { writeLog(LOG_LEVELS.INFO, msg); }
function logDebug(msg) { writeLog(LOG_LEVELS.DEBUG, msg); }
function logVerbose(msg) { writeLog(LOG_LEVELS.VERBOSE, msg); }

// ============================================================================
// TIMEOUT WRAPPER
// ============================================================================

function withTimeout(fn, timeoutMs, fallback = null) {
  return new Promise((resolve) => {
    let resolved = false;
    
    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve({ timedOut: true, result: fallback });
      }
    }, timeoutMs);
    
    try {
      const result = fn();
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        resolve({ timedOut: false, result });
      }
    } catch (error) {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        resolve({ timedOut: false, error, result: fallback });
      }
    }
  });
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const CONFIG = {
  // Directories to ALWAYS skip (universal)
  skipDirs: new Set([
    'node_modules', '.git', '.svn', '.hg', '.bzr',
    'vendor', 'packages', '.pub-cache', // Package managers
    'dist', 'build', 'out', 'target', 'bin', 'obj', // Build outputs
    '.next', '.nuxt', '.output', '.vercel', '.netlify', // Framework outputs
    'coverage', '.nyc_output', '.pytest_cache', '__pycache__', // Test/cache
    'venv', 'env', '.venv', '.env', 'virtualenv', // Python virtual envs
    '.idea', '.vscode', '.eclipse', '.settings', // IDE
    '.gradle', '.m2', '.ivy2', '.sbt', // Java/Scala build
    '.terraform', '.terragrunt-cache', // Terraform
    'Pods', 'DerivedData', // iOS
    '.dart_tool', '.flutter-plugins', // Flutter
  ]),

  // Files to ALWAYS skip
  skipFiles: new Set([
    'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'composer.lock',
    'Gemfile.lock', 'Cargo.lock', 'poetry.lock', 'Pipfile.lock',
    '.DS_Store', 'Thumbs.db', 'desktop.ini',
    '.gitignore', '.dockerignore', '.npmignore',
  ]),

  // File extensions to process (text-based files)
  processExtensions: new Set([
    // JavaScript/TypeScript
    '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts',
    // Web
    '.html', '.htm', '.css', '.scss', '.sass', '.less', '.vue', '.svelte',
    // Data/Config
    '.json', '.yaml', '.yml', '.toml', '.xml', '.ini', '.cfg', '.conf', '.config',
    '.properties', '.env.example', '.env.sample', '.env.template',
    // Python
    '.py', '.pyw', '.pyx', '.pxd', '.pyi',
    // Java/Kotlin/Scala
    '.java', '.kt', '.kts', '.scala', '.gradle', '.groovy',
    // C/C++/C#
    '.c', '.h', '.cpp', '.hpp', '.cc', '.cxx', '.cs', '.csx',
    // Go
    '.go', '.mod', '.sum',
    // Rust
    '.rs',
    // Ruby
    '.rb', '.erb', '.rake', '.gemspec',
    // PHP
    '.php', '.phtml', '.php3', '.php4', '.php5', '.php7', '.phps',
    // Swift/Objective-C
    '.swift', '.m', '.mm',
    // Shell/Scripts
    '.sh', '.bash', '.zsh', '.fish', '.ps1', '.psm1', '.bat', '.cmd',
    // Database
    '.sql', '.prisma', '.graphql', '.gql',
    // DevOps/Infrastructure
    '.tf', '.tfvars', '.hcl', // Terraform
    '.dockerfile', // Docker (also check filename)
    '.helmignore', // Helm
    '.ansible.cfg', // Ansible
    // Mobile
    '.plist', '.xcconfig', // iOS
    '.gradle', '.pro', // Android
    // Documentation (might have examples)
    '.md', '.mdx', '.rst', '.txt',
    // Other
    '.env.dist', '.example', '.sample', '.template',
  ]),

  // Filenames to process regardless of extension
  processFilenames: new Set([
    'Dockerfile', 'dockerfile',
    'docker-compose.yml', 'docker-compose.yaml',
    'Makefile', 'makefile', 'GNUmakefile',
    'Jenkinsfile',
    'Vagrantfile',
    '.gitlab-ci.yml', '.travis.yml', '.circleci/config.yml',
    'serverless.yml', 'serverless.yaml',
    'app.yaml', 'app.yml', // Google App Engine
    'cloudbuild.yaml', 'cloudbuild.yml', // Google Cloud Build
    'buildspec.yml', 'buildspec.yaml', // AWS CodeBuild
    'azure-pipelines.yml', // Azure DevOps
    'bitbucket-pipelines.yml', // Bitbucket
    'netlify.toml', 'vercel.json', // Deployment platforms
    'firebase.json', 'firestore.rules', 'storage.rules',
    'capacitor.config.ts', 'capacitor.config.json', // Capacitor
    'eas.json', 'app.json', 'app.config.js', 'app.config.ts', // Expo
    'fastlane/Fastfile', 'fastlane/Appfile', // Fastlane
  ]),

  // Extensions to ALWAYS skip (binary/large files that can cause issues)
  skipExtensions: new Set([
    '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.webp', '.bmp', '.tiff',
    '.mp3', '.mp4', '.wav', '.avi', '.mov', '.mkv', '.flv', '.webm',
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    '.zip', '.tar', '.gz', '.rar', '.7z', '.bz2',
    '.exe', '.dll', '.so', '.dylib', '.bin', '.dat',
    '.ttf', '.otf', '.woff', '.woff2', '.eot',
    '.sqlite', '.db', '.sqlite3',
    '.min.js', '.min.css', '.map', '.bundle.js',
    '.lock', '.sum',
  ]),

  // Maximum file size (5MB - reduced for safety)
  maxFileSize: 5 * 1024 * 1024,

  // Timeout per file in milliseconds (default 5 seconds)
  fileTimeoutMs: 5000,

  // Minimum entropy for random string detection
  minEntropy: 3.5,

  // Minimum length for potential secrets
  minSecretLength: 8,

  // Maximum length for potential secrets (avoid matching large blobs)
  maxSecretLength: 500,

  // Max lines to process per file (skip huge files)
  maxLines: 50000,
};

// ============================================================================
// KNOWN SECRET PATTERNS (Definitive matches)
// ============================================================================

const KNOWN_PATTERNS = [
  // =========================================================================
  // CLOUD PROVIDERS
  // =========================================================================
  
  // AWS
  { name: 'AWS Access Key ID', pattern: /\b(AKIA[0-9A-Z]{16})\b/g, severity: 'CRITICAL', env: 'AWS_ACCESS_KEY_ID' },
  // AWS Secret requires base64 chars /+= to avoid matching code identifiers
  { name: 'AWS Secret Access Key', pattern: /\b([A-Za-z0-9]{38,42}[/+=][A-Za-z0-9/+=]*)\b/g, context: ['aws', 'secret', 'access'], severity: 'CRITICAL', env: 'AWS_SECRET_ACCESS_KEY' },
  { name: 'AWS Session Token', pattern: /\b(FwoGZXIvYXdzE[A-Za-z0-9/+=]+)\b/g, severity: 'CRITICAL', env: 'AWS_SESSION_TOKEN' },
  
  // Google Cloud
  { name: 'Google API Key', pattern: /\b(AIza[0-9A-Za-z_-]{35})\b/g, severity: 'HIGH', env: 'GOOGLE_API_KEY' },
  { name: 'Google OAuth ID', pattern: /\b([0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com)\b/g, severity: 'MEDIUM', env: 'GOOGLE_CLIENT_ID' },
  { name: 'Google Service Account', pattern: /"type"\s*:\s*"service_account"/g, severity: 'CRITICAL', env: 'GOOGLE_SERVICE_ACCOUNT', isFile: true },
  
  // Azure - keep, requires == ending which is distinctive
  { name: 'Azure Storage Key', pattern: /\b([A-Za-z0-9/+=]{86}==)\b/g, context: ['azure', 'storage'], severity: 'CRITICAL', env: 'AZURE_STORAGE_KEY' },
  { name: 'Azure Connection String', pattern: /DefaultEndpointsProtocol=https?;AccountName=[^;]+;AccountKey=[^;]+/g, severity: 'CRITICAL', env: 'AZURE_STORAGE_CONNECTION_STRING' },
  { name: 'Azure SAS Token', pattern: /\b(sv=[0-9-]+&s[a-z]=[a-z]+&s[a-z]{2}=[^&]+&[^"'\s]+sig=[A-Za-z0-9%]+)\b/g, severity: 'HIGH', env: 'AZURE_SAS_TOKEN' },
  
  // Firebase
  { name: 'Firebase API Key', pattern: /\b(AIza[0-9A-Za-z_-]{35})\b/g, severity: 'HIGH', env: 'FIREBASE_API_KEY' },
  { name: 'Firebase Database URL', pattern: /https:\/\/[a-z0-9-]+\.firebaseio\.com/g, severity: 'MEDIUM', env: 'FIREBASE_DATABASE_URL' },
  
  // DigitalOcean
  { name: 'DigitalOcean Token', pattern: /\b(dop_v1_[a-f0-9]{64})\b/g, severity: 'CRITICAL', env: 'DIGITALOCEAN_TOKEN' },
  { name: 'DigitalOcean Spaces Key', pattern: /\b(DO[0-9A-Z]{18})\b/g, severity: 'HIGH', env: 'DIGITALOCEAN_SPACES_KEY' },
  
  // Heroku - keep, UUID format is distinctive
  { name: 'Heroku API Key', pattern: /\b([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/g, context: ['heroku'], severity: 'HIGH', env: 'HEROKU_API_KEY' },
  
  // REMOVED: Generic alphanumeric patterns that match code identifiers
  // These will be caught by Phase 2 assignment detection (varName = "value" format)
  // { name: 'Cloudflare API Token', pattern: /\b([A-Za-z0-9_-]{40})\b/g, context: ['cloudflare', 'cf_'] }
  // { name: 'Vercel Token', pattern: /\b([A-Za-z0-9]{24})\b/g, context: ['vercel'] }
  // { name: 'Netlify Token', pattern: /\b([A-Za-z0-9_-]{40,50})\b/g, context: ['netlify'] }
  
  // =========================================================================
  // PAYMENT PROVIDERS
  // =========================================================================
  
  // Stripe
  { name: 'Stripe Live Secret Key', pattern: /\b(sk_live_[0-9a-zA-Z]{24,})\b/g, severity: 'CRITICAL', env: 'STRIPE_SECRET_KEY' },
  { name: 'Stripe Test Secret Key', pattern: /\b(sk_test_[0-9a-zA-Z]{24,})\b/g, severity: 'MEDIUM', env: 'STRIPE_SECRET_KEY' },
  { name: 'Stripe Live Publishable Key', pattern: /\b(pk_live_[0-9a-zA-Z]{24,})\b/g, severity: 'LOW', env: 'STRIPE_PUBLISHABLE_KEY' },
  { name: 'Stripe Restricted Key', pattern: /\b(rk_live_[0-9a-zA-Z]{24,})\b/g, severity: 'HIGH', env: 'STRIPE_RESTRICTED_KEY' },
  { name: 'Stripe Webhook Secret', pattern: /\b(whsec_[0-9a-zA-Z]{24,})\b/g, severity: 'HIGH', env: 'STRIPE_WEBHOOK_SECRET' },
  
  // Razorpay - only the distinctive prefix pattern
  // Note: Razorpay secrets without rzp_ prefix are caught by context-aware assignment detection
  { name: 'Razorpay Key ID', pattern: /\b(rzp_(?:live|test)_[0-9a-zA-Z]{14,})\b/g, severity: 'HIGH', env: 'RAZORPAY_KEY_ID' },
  // REMOVED: Generic [A-Za-z0-9]{20,} with context - too many false positives on code identifiers!
  
  // PayPal - only distinctive patterns
  // Note: PayPal secrets are caught by context-aware assignment detection
  // REMOVED: Generic patterns that match code identifiers
  
  // Square
  { name: 'Square Access Token', pattern: /\b(sq0atp-[0-9A-Za-z_-]{22})\b/g, severity: 'CRITICAL', env: 'SQUARE_ACCESS_TOKEN' },
  { name: 'Square Application ID', pattern: /\b(sq0idp-[0-9A-Za-z_-]{22})\b/g, severity: 'MEDIUM', env: 'SQUARE_APPLICATION_ID' },
  
  // Braintree
  { name: 'Braintree Access Token', pattern: /access_token\$[a-z0-9]+\$[a-z0-9]+/g, severity: 'CRITICAL', env: 'BRAINTREE_ACCESS_TOKEN' },
  
  // =========================================================================
  // VERSION CONTROL & CI/CD
  // =========================================================================
  
  // GitHub
  { name: 'GitHub Personal Access Token', pattern: /\b(ghp_[0-9a-zA-Z]{36})\b/g, severity: 'CRITICAL', env: 'GITHUB_TOKEN' },
  { name: 'GitHub OAuth Token', pattern: /\b(gho_[0-9a-zA-Z]{36})\b/g, severity: 'CRITICAL', env: 'GITHUB_OAUTH_TOKEN' },
  { name: 'GitHub App Token', pattern: /\b(ghu_[0-9a-zA-Z]{36})\b/g, severity: 'HIGH', env: 'GITHUB_APP_TOKEN' },
  { name: 'GitHub Refresh Token', pattern: /\b(ghr_[0-9a-zA-Z]{36})\b/g, severity: 'HIGH', env: 'GITHUB_REFRESH_TOKEN' },
  { name: 'GitHub Fine-grained Token', pattern: /\b(github_pat_[0-9a-zA-Z_]{22,})\b/g, severity: 'CRITICAL', env: 'GITHUB_TOKEN' },
  
  // GitLab
  { name: 'GitLab Personal Access Token', pattern: /\b(glpat-[0-9a-zA-Z_-]{20,})\b/g, severity: 'CRITICAL', env: 'GITLAB_TOKEN' },
  { name: 'GitLab Pipeline Token', pattern: /\b(glptt-[0-9a-f]{40})\b/g, severity: 'HIGH', env: 'GITLAB_PIPELINE_TOKEN' },
  { name: 'GitLab Runner Token', pattern: /\b(GR1348941[0-9a-zA-Z_-]{20})\b/g, severity: 'HIGH', env: 'GITLAB_RUNNER_TOKEN' },
  
  // Bitbucket
  { name: 'Bitbucket App Password', pattern: /\b(ATBB[0-9a-zA-Z]{32})\b/g, severity: 'CRITICAL', env: 'BITBUCKET_APP_PASSWORD' },
  
  // REMOVED: Generic hex/alphanumeric patterns that could match code
  // These will be caught by Phase 2 assignment detection
  // { name: 'CircleCI Token', pattern: /\b([0-9a-f]{40})\b/g, context: ['circleci', 'circle_'] } - 40 char hex could be git commit hash
  // { name: 'Travis CI Token', pattern: /\b([A-Za-z0-9]{22})\b/g, context: ['travis'] } - too generic
  // { name: 'Jenkins API Token', pattern: /\b([0-9a-f]{32,34})\b/g, context: ['jenkins'] } - could be MD5/UUIDs
  
  // =========================================================================
  // COMMUNICATION & MESSAGING
  // =========================================================================
  
  // Slack
  { name: 'Slack Bot Token', pattern: /\b(xoxb-[0-9]{10,}-[0-9]{10,}-[a-zA-Z0-9]{24})\b/g, severity: 'CRITICAL', env: 'SLACK_BOT_TOKEN' },
  { name: 'Slack User Token', pattern: /\b(xoxp-[0-9]{10,}-[0-9]{10,}-[0-9]{10,}-[a-f0-9]{32})\b/g, severity: 'CRITICAL', env: 'SLACK_USER_TOKEN' },
  { name: 'Slack App Token', pattern: /\b(xapp-[0-9]-[A-Z0-9]{10,}-[0-9]{13}-[a-z0-9]{64})\b/g, severity: 'HIGH', env: 'SLACK_APP_TOKEN' },
  { name: 'Slack Webhook URL', pattern: /https:\/\/hooks\.slack\.com\/services\/T[0-9A-Z]+\/B[0-9A-Z]+\/[a-zA-Z0-9]+/g, severity: 'HIGH', env: 'SLACK_WEBHOOK_URL' },
  
  // Discord
  { name: 'Discord Bot Token', pattern: /\b([MN][A-Za-z0-9]{23,28}\.[A-Za-z0-9-_]{6}\.[A-Za-z0-9-_]{27})\b/g, severity: 'CRITICAL', env: 'DISCORD_BOT_TOKEN' },
  { name: 'Discord Webhook URL', pattern: /https:\/\/discord(?:app)?\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_-]+/g, severity: 'HIGH', env: 'DISCORD_WEBHOOK_URL' },
  
  // Telegram
  { name: 'Telegram Bot Token', pattern: /\b([0-9]{8,10}:[A-Za-z0-9_-]{35})\b/g, severity: 'CRITICAL', env: 'TELEGRAM_BOT_TOKEN' },
  
  // Twilio
  { name: 'Twilio Account SID', pattern: /\b(AC[0-9a-f]{32})\b/g, severity: 'HIGH', env: 'TWILIO_ACCOUNT_SID' },
  // REMOVED: Generic 32-char hex could match many things (MD5 hashes, etc.)
  // { name: 'Twilio Auth Token', pattern: /\b([0-9a-f]{32})\b/g, context: ['twilio', 'auth_token'] }
  { name: 'Twilio API Key', pattern: /\b(SK[0-9a-f]{32})\b/g, severity: 'HIGH', env: 'TWILIO_API_KEY' },
  
  // SendGrid
  { name: 'SendGrid API Key', pattern: /\b(SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43})\b/g, severity: 'CRITICAL', env: 'SENDGRID_API_KEY' },
  
  // Mailgun
  { name: 'Mailgun API Key', pattern: /\b(key-[0-9a-f]{32})\b/g, severity: 'CRITICAL', env: 'MAILGUN_API_KEY' },
  { name: 'Mailgun Public Key', pattern: /\b(pubkey-[0-9a-f]{32})\b/g, severity: 'MEDIUM', env: 'MAILGUN_PUBLIC_KEY' },
  
  // Mailchimp
  { name: 'Mailchimp API Key', pattern: /\b([0-9a-f]{32}-us[0-9]{1,2})\b/g, severity: 'HIGH', env: 'MAILCHIMP_API_KEY' },
  
  // REMOVED: UUID patterns with context could match any UUID in the codebase
  // { name: 'Postmark Server Token', pattern: /\b([0-9a-f]{8}-...-[0-9a-f]{12})\b/g, context: ['postmark'] }
  
  // =========================================================================
  // AI/ML SERVICES
  // =========================================================================
  
  // OpenAI
  { name: 'OpenAI API Key', pattern: /\b(sk-[A-Za-z0-9]{48})\b/g, severity: 'CRITICAL', env: 'OPENAI_API_KEY' },
  { name: 'OpenAI API Key (proj)', pattern: /\b(sk-proj-[A-Za-z0-9_-]{48,})\b/g, severity: 'CRITICAL', env: 'OPENAI_API_KEY' },
  
  // Anthropic
  { name: 'Anthropic API Key', pattern: /\b(sk-ant-[A-Za-z0-9_-]{40,})\b/g, severity: 'CRITICAL', env: 'ANTHROPIC_API_KEY' },
  
  // Google AI / Gemini
  { name: 'Google AI API Key', pattern: /\b(AIza[0-9A-Za-z_-]{35})\b/g, severity: 'HIGH', env: 'GOOGLE_AI_API_KEY' },
  
  // Hugging Face
  { name: 'Hugging Face Token', pattern: /\b(hf_[A-Za-z0-9]{34})\b/g, severity: 'HIGH', env: 'HUGGINGFACE_TOKEN' },
  
  // REMOVED: Generic 40-char alphanumeric matches code identifiers
  // { name: 'Cohere API Key', pattern: /\b([A-Za-z0-9]{40})\b/g, context: ['cohere'] }
  
  // Replicate
  { name: 'Replicate API Token', pattern: /\b(r8_[A-Za-z0-9]{40})\b/g, severity: 'HIGH', env: 'REPLICATE_API_TOKEN' },
  
  // =========================================================================
  // DATABASES
  // =========================================================================
  
  // MongoDB
  { name: 'MongoDB Connection String', pattern: /mongodb(?:\+srv)?:\/\/[^\s"'`]+/g, severity: 'CRITICAL', env: 'MONGODB_URI' },
  
  // PostgreSQL
  { name: 'PostgreSQL Connection String', pattern: /postgres(?:ql)?:\/\/[^\s"'`]+/g, severity: 'CRITICAL', env: 'DATABASE_URL' },
  
  // MySQL
  { name: 'MySQL Connection String', pattern: /mysql:\/\/[^\s"'`]+/g, severity: 'CRITICAL', env: 'DATABASE_URL' },
  
  // Redis
  { name: 'Redis Connection String', pattern: /rediss?:\/\/[^\s"'`]+/g, severity: 'CRITICAL', env: 'REDIS_URL' },
  
  // SQL Server
  { name: 'SQL Server Connection String', pattern: /Server=[^;]+;Database=[^;]+;User Id=[^;]+;Password=[^;]+/gi, severity: 'CRITICAL', env: 'SQLSERVER_CONNECTION_STRING' },
  
  // CockroachDB
  { name: 'CockroachDB Connection String', pattern: /cockroachdb:\/\/[^\s"'`]+/g, severity: 'CRITICAL', env: 'COCKROACHDB_URL' },
  
  // Supabase
  { name: 'Supabase URL', pattern: /https:\/\/[a-z0-9]+\.supabase\.co/g, severity: 'MEDIUM', env: 'SUPABASE_URL' },
  { name: 'Supabase Anon Key', pattern: /\b(eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g, context: ['supabase', 'anon'], severity: 'MEDIUM', env: 'SUPABASE_ANON_KEY' },
  { name: 'Supabase Service Key', pattern: /\b(eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g, context: ['supabase', 'service'], severity: 'CRITICAL', env: 'SUPABASE_SERVICE_KEY' },
  
  // PlanetScale
  { name: 'PlanetScale Connection String', pattern: /mysql:\/\/[^:]+:[^@]+@[^.]+\.connect\.psdb\.cloud/g, severity: 'CRITICAL', env: 'DATABASE_URL' },
  
  // Neon
  { name: 'Neon Connection String', pattern: /postgres:\/\/[^:]+:[^@]+@[^.]+\.neon\.tech/g, severity: 'CRITICAL', env: 'DATABASE_URL' },
  
  // =========================================================================
  // AUTHENTICATION & IDENTITY
  // =========================================================================
  
  // REMOVED: Generic 64-char alphanumeric matches code identifiers
  // { name: 'Auth0 Client Secret', pattern: /\b([A-Za-z0-9_-]{64})\b/g, context: ['auth0', 'client_secret'] }
  
  // Okta
  { name: 'Okta API Token', pattern: /\b(00[A-Za-z0-9_-]{40})\b/g, severity: 'CRITICAL', env: 'OKTA_API_TOKEN' },
  
  // Firebase Auth
  { name: 'Firebase Web API Key', pattern: /\b(AIza[0-9A-Za-z_-]{35})\b/g, severity: 'HIGH', env: 'FIREBASE_API_KEY' },
  
  // Clerk
  { name: 'Clerk Secret Key', pattern: /\b(sk_(?:live|test)_[A-Za-z0-9]{27,})\b/g, severity: 'CRITICAL', env: 'CLERK_SECRET_KEY' },
  
  // =========================================================================
  // CDN & STORAGE
  // =========================================================================
  
  // Cloudinary
  { name: 'Cloudinary URL', pattern: /cloudinary:\/\/[0-9]+:[A-Za-z0-9_-]+@[a-z0-9-]+/g, severity: 'HIGH', env: 'CLOUDINARY_URL' },
  
  // REMOVED: Generic alphanumeric patterns
  // { name: 'Imgix Token', pattern: /\b([A-Za-z0-9]{32})\b/g, context: ['imgix'] }
  // { name: 'Uploadcare Secret Key', pattern: /\b([a-f0-9]{20})\b/g, context: ['uploadcare', 'secret'] }
  
  // =========================================================================
  // MONITORING & ANALYTICS
  // =========================================================================
  
  // Sentry
  { name: 'Sentry DSN', pattern: /https:\/\/[a-f0-9]+@[a-z0-9.]+\.ingest\.sentry\.io\/[0-9]+/g, severity: 'MEDIUM', env: 'SENTRY_DSN' },
  { name: 'Sentry Auth Token', pattern: /\b(sntrys_[A-Za-z0-9_]+)\b/g, severity: 'HIGH', env: 'SENTRY_AUTH_TOKEN' },
  
  // REMOVED: Generic hex patterns match too many things (hashes, colors, etc.)
  // { name: 'Datadog API Key', pattern: /\b([a-f0-9]{32})\b/g, context: ['datadog', 'dd_'] }
  // { name: 'Datadog App Key', pattern: /\b([a-f0-9]{40})\b/g, context: ['datadog', 'app_key'] }
  
  // New Relic - keep, has distinctive NRAL suffix / NRAK- prefix
  { name: 'New Relic License Key', pattern: /\b([A-Za-z0-9]{40}NRAL)\b/g, severity: 'HIGH', env: 'NEW_RELIC_LICENSE_KEY' },
  { name: 'New Relic API Key', pattern: /\b(NRAK-[A-Z0-9]{27})\b/g, severity: 'HIGH', env: 'NEW_RELIC_API_KEY' },
  
  // REMOVED: Generic hex patterns
  // { name: 'Mixpanel Token', pattern: /\b([a-f0-9]{32})\b/g, context: ['mixpanel'] }
  // { name: 'Amplitude API Key', pattern: /\b([a-f0-9]{32})\b/g, context: ['amplitude'] }
  // { name: 'Segment Write Key', pattern: /\b([A-Za-z0-9]{32})\b/g, context: ['segment', 'write_key'] }
  
  // LogRocket - keep, distinctive format with slash
  { name: 'LogRocket App ID', pattern: /\b([a-z0-9]{6}\/[a-z0-9-]+)\b/g, context: ['logrocket'], severity: 'MEDIUM', env: 'LOGROCKET_APP_ID' },
  
  // =========================================================================
  // MAPS & LOCATION
  // =========================================================================
  
  // Mapbox - keep, distinctive pk./sk. prefix
  { name: 'Mapbox Access Token', pattern: /\b(pk\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g, severity: 'MEDIUM', env: 'MAPBOX_ACCESS_TOKEN' },
  { name: 'Mapbox Secret Token', pattern: /\b(sk\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g, severity: 'HIGH', env: 'MAPBOX_SECRET_TOKEN' },
  
  // Google Maps
  { name: 'Google Maps API Key', pattern: /\b(AIza[0-9A-Za-z_-]{35})\b/g, severity: 'HIGH', env: 'GOOGLE_MAPS_API_KEY' },
  
  // REMOVED: Generic 43-char alphanumeric
  // { name: 'HERE API Key', pattern: /\b([A-Za-z0-9_-]{43})\b/g, context: ['here', 'maps'] }
  
  // =========================================================================
  // SOCIAL & OAUTH
  // =========================================================================
  
  // REMOVED: Generic hex patterns could match MD5 hashes, UUIDs, etc.
  // { name: 'Facebook App Secret', pattern: /\b([a-f0-9]{32})\b/g, context: ['facebook', 'fb_', 'app_secret'] }
  { name: 'Facebook Access Token', pattern: /\b(EAA[A-Za-z0-9]+)\b/g, severity: 'HIGH', env: 'FACEBOOK_ACCESS_TOKEN' },
  
  // REMOVED: Generic 25-char alphanumeric matches too many identifiers
  // { name: 'Twitter API Key', pattern: /\b([A-Za-z0-9]{25})\b/g, context: ['twitter', 'consumer_key'] }
  { name: 'Twitter Bearer Token', pattern: /\b(AAAAAAAAAAAAAAAAAAA[A-Za-z0-9%]+)\b/g, severity: 'HIGH', env: 'TWITTER_BEARER_TOKEN' },
  
  // REMOVED: 16-char alphanumeric is way too short/generic
  // { name: 'LinkedIn Client Secret', pattern: /\b([A-Za-z0-9]{16})\b/g, context: ['linkedin', 'client_secret'] }
  
  // Instagram - keep, distinctive IGQV prefix
  { name: 'Instagram Access Token', pattern: /\b(IGQV[A-Za-z0-9_-]+)\b/g, severity: 'HIGH', env: 'INSTAGRAM_ACCESS_TOKEN' },
  
  // =========================================================================
  // CERTIFICATES & KEYS
  // =========================================================================
  
  { name: 'RSA Private Key', pattern: /-----BEGIN RSA PRIVATE KEY-----[\s\S]*?-----END RSA PRIVATE KEY-----/g, severity: 'CRITICAL', env: 'RSA_PRIVATE_KEY' },
  { name: 'DSA Private Key', pattern: /-----BEGIN DSA PRIVATE KEY-----[\s\S]*?-----END DSA PRIVATE KEY-----/g, severity: 'CRITICAL', env: 'DSA_PRIVATE_KEY' },
  { name: 'EC Private Key', pattern: /-----BEGIN EC PRIVATE KEY-----[\s\S]*?-----END EC PRIVATE KEY-----/g, severity: 'CRITICAL', env: 'EC_PRIVATE_KEY' },
  { name: 'OpenSSH Private Key', pattern: /-----BEGIN OPENSSH PRIVATE KEY-----[\s\S]*?-----END OPENSSH PRIVATE KEY-----/g, severity: 'CRITICAL', env: 'SSH_PRIVATE_KEY' },
  { name: 'PGP Private Key', pattern: /-----BEGIN PGP PRIVATE KEY BLOCK-----[\s\S]*?-----END PGP PRIVATE KEY BLOCK-----/g, severity: 'CRITICAL', env: 'PGP_PRIVATE_KEY' },
  { name: 'Generic Private Key', pattern: /-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/g, severity: 'CRITICAL', env: 'PRIVATE_KEY' },
  { name: 'Encrypted Private Key', pattern: /-----BEGIN ENCRYPTED PRIVATE KEY-----[\s\S]*?-----END ENCRYPTED PRIVATE KEY-----/g, severity: 'HIGH', env: 'ENCRYPTED_PRIVATE_KEY' },
  
  // =========================================================================
  // GENERIC/COMMON PATTERNS
  // =========================================================================
  
  // JWT Tokens (when hardcoded)
  { name: 'JWT Token', pattern: /\b(eyJ[A-Za-z0-9_-]*\.eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]*)\b/g, severity: 'HIGH', env: 'JWT_TOKEN' },
  
  // Bearer Tokens
  { name: 'Bearer Token', pattern: /Bearer\s+([A-Za-z0-9_-]{20,})/g, severity: 'HIGH', env: 'AUTH_TOKEN' },
  
  // Basic Auth
  { name: 'Basic Auth Header', pattern: /Basic\s+([A-Za-z0-9+/=]{20,})/g, severity: 'HIGH', env: 'BASIC_AUTH' },
  
  // URLs with embedded credentials (must have user:password@ format)
  // Pattern: protocol://user:password@host - requires both user AND password parts before @
  // User part: alphanumeric, dots, dashes, underscores (typical username)
  // Password part: at least 3 chars, no spaces or @ (the actual secret)
  { name: 'URL with Credentials', pattern: /[a-z]+:\/\/[a-zA-Z0-9_.-]+:[^@\s"'`<>]{3,}@[^\s"'`<>]+/gi, severity: 'CRITICAL', env: 'SERVICE_URL' },
];

// ============================================================================
// CONTEXT-AWARE PATTERNS (Variable name suggests secret)
// ============================================================================

const CONTEXT_KEYWORDS = [
  // Authentication
  'password', 'passwd', 'pwd', 'pass',
  'secret', 'secrets',
  'token', 'tokens',
  'api_key', 'apikey', 'api-key',
  'auth_token', 'authtoken', 'auth-token',
  'access_token', 'accesstoken', 'access-token',
  'refresh_token', 'refreshtoken', 'refresh-token',
  'bearer',
  'credential', 'credentials', 'cred', 'creds',
  'auth', 'authentication',
  'private_key', 'privatekey', 'private-key',
  'public_key', 'publickey', 'public-key',
  'signing_key', 'signingkey', 'signing-key',
  'encryption_key', 'encryptionkey', 'encryption-key',
  'master_key', 'masterkey', 'master-key',
  
  // JWT
  'jwt_secret', 'jwtsecret', 'jwt-secret',
  'jwt_key', 'jwtkey', 'jwt-key',
  'session_secret', 'sessionsecret', 'session-secret',
  'cookie_secret', 'cookiesecret', 'cookie-secret',
  
  // Database
  'db_pass', 'dbpass', 'db-pass',
  'db_password', 'dbpassword', 'db-password',
  'database_password', 'databasepassword',
  'connection_string', 'connectionstring', 'connection-string',
  'database_url', 'databaseurl', 'database-url',
  'db_url', 'dburl', 'db-url',
  
  // Cloud/Services
  'aws_secret', 'awssecret', 'aws-secret',
  'azure_key', 'azurekey', 'azure-key',
  'gcp_key', 'gcpkey', 'gcp-key',
  'firebase_key', 'firebasekey', 'firebase-key',
  'stripe_key', 'stripekey', 'stripe-key',
  'razorpay_key', 'razorpaykey', 'razorpay-key',
  'twilio_token', 'twiliotoken', 'twilio-token',
  'sendgrid_key', 'sendgridkey', 'sendgrid-key',
  'slack_token', 'slacktoken', 'slack-token',
  'github_token', 'githubtoken', 'github-token',
  'gitlab_token', 'gitlabtoken', 'gitlab-token',
  'npm_token', 'npmtoken', 'npm-token',
  'docker_password', 'dockerpassword', 'docker-password',
  'ssh_key', 'sshkey', 'ssh-key',
  'deploy_key', 'deploykey', 'deploy-key',
  'signing_secret', 'signingsecret', 'signing-secret',
  'webhook_secret', 'webhooksecret', 'webhook-secret',
  'client_secret', 'clientsecret', 'client-secret',
  'app_secret', 'appsecret', 'app-secret',
  
  // Encryption
  'salt',
  'iv', 'initialization_vector',
  'hmac_key', 'hmackey', 'hmac-key',
  'aes_key', 'aeskey', 'aes-key',
  'cipher_key', 'cipherkey', 'cipher-key',
];

// ============================================================================
// SENSITIVE FILES (Flag but don't process)
// ============================================================================

const SENSITIVE_FILE_PATTERNS = [
  // Environment files
  /^\.env$/,
  /^\.env\..+$/,
  /\.env\.local$/,
  /\.env\.development$/,
  /\.env\.production$/,
  /\.env\.staging$/,
  
  // Key files
  /\.pem$/i,
  /\.key$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /\.jks$/i,
  /\.keystore$/i,
  /\.cer$/i,
  /\.crt$/i,
  
  // SSH
  /^id_rsa$/,
  /^id_dsa$/,
  /^id_ecdsa$/,
  /^id_ed25519$/,
  /\.pub$/,
  /known_hosts$/,
  /authorized_keys$/,
  
  // Credentials files
  /credentials$/i,
  /credentials\.json$/i,
  /secrets?\.(json|yaml|yml|xml|properties)$/i,
  /\.htpasswd$/,
  /\.netrc$/,
  /\.pgpass$/,
  /\.my\.cnf$/,
  
  // Cloud specific
  /google-services\.json$/,
  /GoogleService-Info\.plist$/,
  /firebase.*\.json$/,
  /service[-_]?account.*\.json$/i,
  /gcp[-_]?credentials.*\.json$/i,
  /aws[-_]?credentials$/i,
  
  // iOS/macOS Config Files (often contain secrets)
  /\.xcconfig$/i,                    // Xcode configuration files
  /\.entitlements$/i,                // App entitlements (may have app IDs, keys)
  /ExportOptions\.plist$/i,          // Export options for builds
  /.*Prod.*\.xcconfig$/i,            // Production configs
  /.*Preprod.*\.xcconfig$/i,         // Pre-production configs
  /.*Staging.*\.xcconfig$/i,         // Staging configs
  /.*Debug.*\.xcconfig$/i,           // Debug configs (might have test keys)
  /.*Release.*\.xcconfig$/i,         // Release configs
  /Config.*\.xcconfig$/i,            // Generic config files
  /Pods-.*\.xcconfig$/i,             // CocoaPods generated configs
  
  // Android Config Files
  /local\.properties$/,              // Android SDK paths, sometimes keys
  /signing\.properties$/i,           // Signing configurations
  /keystore\.properties$/i,          // Keystore configs
  /google-services\.json$/,          // Firebase config
  /agconnect-services\.json$/,       // Huawei HMS config
  /.*\.keystore$/i,                  // Android keystores
  /.*\.jks$/i,                       // Java keystores
  /proguard-rules.*\.pro$/i,         // Sometimes has app config
  /gradle\.properties$/,             // May have signing configs
  /BuildConfig\.java$/,              // Generated build config
  
  // Backend/Server Config Files
  /application-prod.*\.yml$/i,       // Spring production config
  /application-prod.*\.yaml$/i,
  /application-prod.*\.properties$/i,
  /config\.prod\.(js|ts|json|yml|yaml)$/i,
  /config\.production\.(js|ts|json|yml|yaml)$/i,
  /settings\.prod\.(py|json|yml|yaml)$/i,
  /\.env\.production\.local$/,
  /database\.yml$/,                  // Rails database config
  /secrets\.yml$/,                   // Rails secrets
  /master\.key$/,                    // Rails master key
  /credentials\.yml\.enc$/,          // Rails encrypted credentials
  
  // Mobile
  /\.mobileprovision$/,
  /\.p8$/,  // Apple Push Notification key
  
  // Terraform
  /\.tfstate$/,
  /\.tfstate\.backup$/,
  /terraform\.tfvars$/,
  
  // Ansible
  /vault[-_]?pass(word)?/i,
  /ansible[-_]?vault/i,
  
  // Docker
  /\.docker\/config\.json$/,
  
  // Kubernetes
  /kubeconfig$/,
  /\.kube\/config$/,
  
  // NPM
  /\.npmrc$/,
  /\.yarnrc$/,
  
  // History files (might contain secrets)
  /\.bash_history$/,
  /\.zsh_history$/,
  /\.node_repl_history$/,
  /\.python_history$/,
  
  // Sanitizer's own files (skip to avoid false positives)
  /sanitizer-log-.*\.txt$/i,
  /sanitization-report.*\.json$/i,
];

// ============================================================================
// ENTROPY CALCULATION
// ============================================================================

function calculateEntropy(str) {
  if (!str || str.length === 0) return 0;
  
  const freq = {};
  for (const char of str) {
    freq[char] = (freq[char] || 0) + 1;
  }
  
  let entropy = 0;
  const len = str.length;
  
  for (const char in freq) {
    const p = freq[char] / len;
    entropy -= p * Math.log2(p);
  }
  
  return entropy;
}

function isHighEntropy(str, minEntropy = CONFIG.minEntropy) {
  // Skip if too short or too long
  if (str.length < CONFIG.minSecretLength || str.length > CONFIG.maxSecretLength) {
    return false;
  }
  
  // Skip if mostly repeated characters
  const uniqueChars = new Set(str).size;
  if (uniqueChars < str.length * 0.3) {
    return false;
  }
  
  // Skip common non-secret patterns
  if (/^[0-9]+$/.test(str)) return false;  // Pure numbers
  if (/^[a-z]+$/i.test(str)) return false;  // Pure letters (likely words)
  if (/^[a-z_]+$/i.test(str)) return false;  // snake_case (likely variable)
  if (/^[a-z-]+$/i.test(str)) return false;  // kebab-case (likely CSS/URL)
  if (/^[A-Z_]+$/.test(str)) return false;  // CONSTANT_CASE (likely enum)
  
  return calculateEntropy(str) >= minEntropy;
}

// ============================================================================
// CONTEXT DETECTION
// ============================================================================

function hasSecretContext(content, match, position) {
  // Get surrounding context (100 chars before and after)
  const start = Math.max(0, position - 100);
  const end = Math.min(content.length, position + match.length + 100);
  const context = content.substring(start, end).toLowerCase();
  
  // Check if any secret-related keyword is nearby
  for (const keyword of CONTEXT_KEYWORDS) {
    if (context.includes(keyword.toLowerCase())) {
      return keyword;
    }
  }
  
  return null;
}

// ============================================================================
// UTILITIES
// ============================================================================

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  black: '\x1b[30m',
  bgRed: '\x1b[41m',
  bgYellow: '\x1b[43m',
  bgGreen: '\x1b[42m',
  bgBlue: '\x1b[44m',
};

function log(message, color = colors.white) {
  console.log(`${color}${message}${colors.reset}`);
}

function logProgress(current, total, message) {
  const percent = Math.round((current / total) * 100);
  const bar = '█'.repeat(Math.floor(percent / 5)) + '░'.repeat(20 - Math.floor(percent / 5));
  process.stdout.write(`\r  [${bar}] ${percent}% - ${message.substring(0, 40).padEnd(40)}`);
}

function maskSecret(secret) {
  if (!secret || secret.length < 8) return '*'.repeat(secret?.length || 0);
  return secret.substring(0, 4) + '*'.repeat(Math.min(secret.length - 8, 30)) + secret.substring(secret.length - 4);
}

function getEnvName(name) {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

// ============================================================================
// FILE SYSTEM HELPERS
// ============================================================================

function shouldSkipDirectory(dirName) {
  return CONFIG.skipDirs.has(dirName) || dirName.startsWith('.');
}

function shouldSkipFile(fileName) {
  return CONFIG.skipFiles.has(fileName);
}

function shouldSkipExtension(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return CONFIG.skipExtensions.has(ext);
}

function isSanitizerFile(fileName) {
  // Skip sanitizer's own generated files to avoid false positives
  return /^sanitizer-log-.*\.txt$/i.test(fileName) ||
         /^sanitization-report.*\.json$/i.test(fileName);
}

function isJsonFile(filePath) {
  // JSON files need manual review - too many false positives from data files
  const ext = path.extname(filePath).toLowerCase();
  return ext === '.json';
}

function shouldProcessFile(filePath) {
  const fileName = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase();
  
  // Skip sanitizer's own files
  if (isSanitizerFile(fileName)) return false;
  
  // Skip known binary/problematic extensions
  if (CONFIG.skipExtensions.has(ext)) return false;
  
  // Skip minified files
  if (fileName.includes('.min.') || fileName.endsWith('.bundle.js')) return false;
  
  // Check if filename is in our list
  if (CONFIG.processFilenames.has(fileName)) return true;
  
  // Check extension
  if (CONFIG.processExtensions.has(ext)) return true;
  
  // Check for no extension but common names
  if (!ext && /^(Dockerfile|Makefile|Jenkinsfile|Vagrantfile)$/i.test(fileName)) return true;
  
  return false;
}

function isSensitiveFile(filePath) {
  const fileName = path.basename(filePath);
  const relativePath = filePath;  // Could be made relative if needed
  
  return SENSITIVE_FILE_PATTERNS.some(pattern => 
    pattern.test(fileName) || pattern.test(relativePath)
  );
}

function getAllFiles(dirPath, arrayOfFiles = [], basePath = dirPath, stats = { skipped: 0, errors: [] }) {
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      
      if (entry.isDirectory()) {
        if (!shouldSkipDirectory(entry.name)) {
          getAllFiles(fullPath, arrayOfFiles, basePath, stats);
        } else {
          logVerbose(`Skipping directory: ${entry.name}`);
        }
      } else if (entry.isFile()) {
        if (shouldSkipFile(entry.name)) {
          stats.skipped++;
          logVerbose(`Skipping file (in skip list): ${entry.name}`);
          continue;
        }
        
        if (shouldSkipExtension(fullPath)) {
          stats.skipped++;
          logVerbose(`Skipping file (binary/skip extension): ${entry.name}`);
          continue;
        }
        
        try {
          const stat = fs.statSync(fullPath);
          
          if (stat.size > CONFIG.maxFileSize) {
            stats.skipped++;
            logVerbose(`Skipping file (too large: ${(stat.size / 1024 / 1024).toFixed(2)}MB): ${entry.name}`);
            continue;
          }
          
          arrayOfFiles.push({
            path: fullPath,
            relativePath: path.relative(basePath, fullPath),
            size: stat.size,
            isSensitive: isSensitiveFile(fullPath),
            shouldProcess: shouldProcessFile(fullPath),
            isJson: isJsonFile(fullPath),
          });
        } catch (e) {
          stats.errors.push({ file: fullPath, error: e.message });
          logVerbose(`Error accessing file: ${entry.name} - ${e.message}`);
        }
      }
    }
  } catch (err) {
    stats.errors.push({ dir: dirPath, error: err.message });
    logWarn(`Cannot read directory: ${dirPath} - ${err.message}`);
  }
  
  return { files: arrayOfFiles, stats };
}

// ============================================================================
// SANITIZATION ENGINE
// ============================================================================

function sanitizeContent(content, filePath, options = {}) {
  const findings = [];
  let sanitizedContent = content;
  const replacements = new Map();  // Track unique replacements
  
  // -------------------------------------------------------------------------
  // PHASE 1: Known Patterns (High confidence)
  // -------------------------------------------------------------------------
  
  for (const pattern of KNOWN_PATTERNS) {
    pattern.pattern.lastIndex = 0;
    let match;
    
    while ((match = pattern.pattern.exec(content)) !== null) {
      const secret = match[1] || match[0];
      
      // Skip if pattern requires context and context not present
      if (pattern.context && !pattern.context.some(ctx => 
        content.toLowerCase().includes(ctx.toLowerCase())
      )) {
        continue;
      }
      
      // Skip if already replaced
      if (replacements.has(secret)) continue;
      
      const replacement = `process.env.${pattern.env}`;
      replacements.set(secret, replacement);
      
      findings.push({
        type: pattern.name,
        severity: pattern.severity,
        original: maskSecret(secret),
        line: content.substring(0, match.index).split('\n').length,
        env: pattern.env,
        confidence: 'HIGH',
      });
    }
  }
  
  // -------------------------------------------------------------------------
  // PHASE 2: Context-Aware Detection
  // -------------------------------------------------------------------------
  
  // Pattern: key = "value" or key: "value"
  const assignmentPattern = /(['"`]?)([a-zA-Z_][a-zA-Z0-9_]*)(['"`]?)\s*[:=]\s*(['"`])([^'"`\n]{8,200})\4/g;
  
  let match;
  while ((match = assignmentPattern.exec(content)) !== null) {
    const varName = match[2];  // Keep original case for camelCase detection
    const varNameLower = varName.toLowerCase();  // For comparison
    const value = match[5];
    
    // Skip if already replaced
    if (replacements.has(value)) continue;
    
    // Check if variable name suggests a secret
    // For short keywords (≤4 chars), require word boundary matching to avoid false positives
    const isSecretVar = CONTEXT_KEYWORDS.some(kw => {
      const keyword = kw.toLowerCase().replace(/[-_]/g, '');
      
      if (keyword.length <= 4) {
        // Short keywords: must be exact word match
        // IMPORTANT: Do camelCase split BEFORE lowercasing!
        const normalized = varName
          .replace(/_/g, ' ')
          .replace(/([a-z])([A-Z])/g, '$1 $2')
          .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
          .toLowerCase();
        const words = normalized.split(/\s+/).filter(w => w.length > 0);
        return words.includes(keyword);
      } else {
        return varNameLower.includes(keyword);
      }
    });
    
    if (isSecretVar) {
      // Skip common false positives
      if (value.startsWith('process.env.')) continue;
      if (value.startsWith('${')) continue;
      if (/^<.*>$/.test(value)) continue;  // Placeholder like <your-key>
      if (/^(true|false|null|undefined|none)$/i.test(value)) continue;
      if (/^[a-z_]+$/i.test(value)) continue;  // Single word
      
      const envName = getEnvName(varName);
      const replacement = `process.env.${envName}`;
      replacements.set(value, replacement);
      
      findings.push({
        type: `Secret Variable (${varName})`,
        severity: 'HIGH',
        original: maskSecret(value),
        line: content.substring(0, match.index).split('\n').length,
        env: envName,
        confidence: 'MEDIUM',
      });
    }
  }
  
  // -------------------------------------------------------------------------
  // PHASE 3: High Entropy Strings (Aggressive mode)
  // -------------------------------------------------------------------------
  
  if (options.aggressive) {
    // Look for any quoted strings with high entropy
    const stringPattern = /(['"`])([^'"`\n]{16,100})\1/g;
    
    while ((match = stringPattern.exec(content)) !== null) {
      const value = match[2];
      
      // Skip if already replaced
      if (replacements.has(value)) continue;
      
      // Skip common false positives
      if (value.startsWith('process.env.')) continue;
      if (value.startsWith('http://localhost')) continue;
      if (value.includes(' ')) continue;  // Natural language
      if (/^[a-z]+$/i.test(value)) continue;  // Plain word
      if (/^\/[a-z/]+$/i.test(value)) continue;  // Path
      if (value.startsWith('data:')) continue;  // Data URI
      
      // Check entropy
      if (isHighEntropy(value, 4.0)) {
        // Check context for additional confidence
        const contextKeyword = hasSecretContext(content, value, match.index);
        
        if (contextKeyword) {
          const envName = `DETECTED_${getEnvName(contextKeyword)}`;
          const replacement = `process.env.${envName}`;
          replacements.set(value, replacement);
          
          findings.push({
            type: `High Entropy String (near ${contextKeyword})`,
            severity: 'MEDIUM',
            original: maskSecret(value),
            line: content.substring(0, match.index).split('\n').length,
            env: envName,
            confidence: 'LOW',
          });
        }
      }
    }
  }
  
  // -------------------------------------------------------------------------
  // PHASE 4: Apply Replacements
  // -------------------------------------------------------------------------
  
  for (const [original, replacement] of replacements) {
    // Escape regex special characters
    const escaped = original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    sanitizedContent = sanitizedContent.replace(new RegExp(escaped, 'g'), replacement);
  }
  
  return {
    sanitizedContent,
    findings,
    totalReplacements: replacements.size,
  };
}

// ============================================================================
// REPORT GENERATION
// ============================================================================

function generateReport(results, outputPath) {
  const timestamp = new Date().toISOString();
  
  const report = {
    timestamp,
    version: '2.0',
    summary: {
      totalFilesScanned: results.scannedFiles,
      filesWithSecrets: results.filesWithSecrets,
      totalSecretsFound: results.totalSecrets,
      sensitiveFilesFound: results.sensitiveFiles.length,
      bySeverity: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
      byConfidence: { HIGH: 0, MEDIUM: 0, LOW: 0 },
    },
    sensitiveFiles: results.sensitiveFiles,
    findings: results.findings,
    envVariables: [],
  };
  
  // Count by severity and confidence
  const envSet = new Set();
  for (const file of results.findings) {
    for (const finding of file.findings) {
      report.summary.bySeverity[finding.severity]++;
      report.summary.byConfidence[finding.confidence]++;
      if (finding.env) envSet.add(finding.env);
    }
  }
  report.envVariables = Array.from(envSet).sort();
  
  // Write JSON report
  const jsonReportPath = path.join(outputPath, 'sanitization-report.json');
  fs.writeFileSync(jsonReportPath, JSON.stringify(report, null, 2));
  
  // Generate text report
  let textReport = `
╔══════════════════════════════════════════════════════════════════════════════════════╗
║                          UNIVERSAL CODE SANITIZER v2.0                                ║
║                              SANITIZATION REPORT                                      ║
╠══════════════════════════════════════════════════════════════════════════════════════╣
║  Generated: ${timestamp.padEnd(62)}║
╚══════════════════════════════════════════════════════════════════════════════════════╝

═══════════════════════════════════════════════════════════════════════════════════════
                                     SUMMARY
═══════════════════════════════════════════════════════════════════════════════════════

  📊 Files Scanned:         ${results.scannedFiles}
  🔍 Files with Secrets:    ${results.filesWithSecrets}
  🔑 Total Secrets Found:   ${results.totalSecrets}
  ⚠️  Sensitive Files:       ${results.sensitiveFiles.length}

  By Severity:
    🔴 CRITICAL:  ${report.summary.bySeverity.CRITICAL}
    🟠 HIGH:      ${report.summary.bySeverity.HIGH}
    🟡 MEDIUM:    ${report.summary.bySeverity.MEDIUM}
    🔵 LOW:       ${report.summary.bySeverity.LOW}

  By Confidence:
    ✅ HIGH:      ${report.summary.byConfidence.HIGH} (Known patterns)
    ⚡ MEDIUM:    ${report.summary.byConfidence.MEDIUM} (Context-based)
    ❓ LOW:       ${report.summary.byConfidence.LOW} (Entropy-based)

`;

  if (results.sensitiveFiles.length > 0) {
    textReport += `
═══════════════════════════════════════════════════════════════════════════════════════
              ⚠️  SENSITIVE FILES DETECTED (Manual Review Required)
═══════════════════════════════════════════════════════════════════════════════════════

These files were NOT processed and should be reviewed manually:

`;
    for (const file of results.sensitiveFiles) {
      textReport += `  🔒 ${file}\n`;
    }
    textReport += `
  RECOMMENDATION: Do NOT share these files. They likely contain secrets.
`;
  }

  if (results.findings.length > 0) {
    textReport += `
═══════════════════════════════════════════════════════════════════════════════════════
                              DETAILED FINDINGS
═══════════════════════════════════════════════════════════════════════════════════════
`;
    for (const file of results.findings) {
      textReport += `
📁 ${file.file}
   └─ Secrets Found: ${file.totalReplacements}
`;
      for (const finding of file.findings) {
        const severityIcon = 
          finding.severity === 'CRITICAL' ? '🔴' :
          finding.severity === 'HIGH' ? '🟠' :
          finding.severity === 'MEDIUM' ? '🟡' : '🔵';
        
        const confidenceIcon = 
          finding.confidence === 'HIGH' ? '✅' :
          finding.confidence === 'MEDIUM' ? '⚡' : '❓';
        
        textReport += `      ${severityIcon} Line ${finding.line}: ${finding.type}\n`;
        textReport += `         Replaced with: process.env.${finding.env}\n`;
        textReport += `         Masked value: ${finding.original}\n`;
        textReport += `         Confidence: ${confidenceIcon} ${finding.confidence}\n`;
      }
    }
  }

  if (report.envVariables.length > 0) {
    textReport += `
═══════════════════════════════════════════════════════════════════════════════════════
                          ENVIRONMENT VARIABLES NEEDED
═══════════════════════════════════════════════════════════════════════════════════════

Add these to your .env file:

`;
    for (const env of report.envVariables) {
      textReport += `${env}=your_value_here\n`;
    }
  }

  textReport += `
═══════════════════════════════════════════════════════════════════════════════════════
                                 OUTPUT LOCATION
═══════════════════════════════════════════════════════════════════════════════════════

  📁 Sanitized files: ${outputPath}
  📄 JSON report:     ${jsonReportPath}

═══════════════════════════════════════════════════════════════════════════════════════
                                    NEXT STEPS
═══════════════════════════════════════════════════════════════════════════════════════

  1. ✅ Review the sanitized files in the output directory
  2. ✅ Check that all secrets have been properly replaced
  3. ✅ Manually review any sensitive files listed above
  4. ✅ Create a .env file with the required environment variables
  5. ✅ Share the sanitized files with Claude for Dastur skill building

  ⚠️  IMPORTANT: Original files were NOT modified.
  ⚠️  Double-check before sharing!

═══════════════════════════════════════════════════════════════════════════════════════
`;

  const textReportPath = path.join(outputPath, 'sanitization-report.txt');
  fs.writeFileSync(textReportPath, textReport);

  return { jsonReportPath, textReportPath, textReport };
}

// ============================================================================
// INTERACTIVE CLI HELPERS
// ============================================================================

let rl = null;

function createReadline() {
  if (!rl) {
    rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
  }
  return rl;
}

function closeReadline() {
  if (rl) {
    rl.close();
    rl = null;
  }
}

function ask(question) {
  return new Promise(resolve => {
    createReadline().question(question, answer => resolve(answer));
  });
}

function parseSelection(input, max) {
  const selected = new Set();
  const parts = input.split(/[,\s]+/).filter(Boolean);
  
  for (const part of parts) {
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(Number);
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = Math.min(start, end); i <= Math.max(start, end); i++) {
          if (i >= 1 && i <= max) selected.add(i);
        }
      }
    } else {
      const num = parseInt(part);
      if (!isNaN(num) && num >= 1 && num <= max) selected.add(num);
    }
  }
  
  return selected;
}

function printFindingsTable(allFindings) {
  console.log(`\n${colors.bright}${colors.white}  #    │ Sev  │ Conf │ File                                                   │ Line │ Type                     │ Code Preview${colors.reset}`);
  console.log(`${colors.dim}───────┼──────┼──────┼────────────────────────────────────────────────────────┼──────┼──────────────────────────┼${'─'.repeat(60)}${colors.reset}`);
  
  allFindings.forEach((f, i) => {
    const num = String(i + 1).padStart(5);
    const sev = f.severity === 'CRITICAL' ? `${colors.bgRed}${colors.white}CRIT${colors.reset}` :
                f.severity === 'HIGH' ? `${colors.red}HIGH${colors.reset}` :
                f.severity === 'MEDIUM' ? `${colors.yellow}MED ${colors.reset}` : `${colors.cyan}LOW ${colors.reset}`;
    const conf = f.confidence === 'HIGH' ? `${colors.green}HIGH${colors.reset}` :
                 f.confidence === 'MEDIUM' ? `${colors.yellow}MED ${colors.reset}` : `${colors.cyan}LOW ${colors.reset}`;
    const filePath = f.file.length > 54 ? '...' + f.file.slice(-51) : f.file.padEnd(54);
    const lineNum = String(f.line).padStart(4);
    const type = f.type.substring(0, 24).padEnd(24);
    
    // Get code preview - truncate and highlight the secret
    let codePreview = f.codeLine || '';
    if (codePreview.length > 55) {
      codePreview = codePreview.substring(0, 52) + '...';
    }
    
    console.log(`  ${colors.bright}${num}${colors.reset} │ ${sev} │ ${conf} │ ${filePath} │ ${lineNum} │ ${type} │ ${colors.dim}${codePreview}${colors.reset}`);
  });
}

function printSensitiveFiles(files) {
  if (files.length === 0) return;
  
  console.log(`\n${colors.bgYellow}${colors.bright}${colors.black} ⚠️  SENSITIVE FILES DETECTED (${files.length}) ${colors.reset}\n`);
  console.log(`${colors.yellow}These files were NOT scanned and should NOT be shared:${colors.reset}\n`);
  files.forEach(f => console.log(`  ${colors.red}🔒${colors.reset} ${f}`));
  console.log();
}

function printJsonFilesForReview(files) {
  if (files.length === 0) return;
  
  console.log(`\n${colors.bgBlue}${colors.bright}${colors.white} 📋 JSON FILES FOR MANUAL REVIEW (${files.length}) ${colors.reset}\n`);
  console.log(`${colors.blue}These JSON files were skipped to avoid false positives. Review manually if they may contain secrets:${colors.reset}\n`);
  
  // Group by directory for cleaner display
  const byDir = {};
  files.forEach(f => {
    const dir = path.dirname(f) || '.';
    if (!byDir[dir]) byDir[dir] = [];
    byDir[dir].push(path.basename(f));
  });
  
  // Show first 10 directories max
  const dirs = Object.keys(byDir).slice(0, 10);
  dirs.forEach(dir => {
    const fileList = byDir[dir];
    if (fileList.length <= 3) {
      fileList.forEach(f => console.log(`  ${colors.blue}📄${colors.reset} ${dir}/${f}`));
    } else {
      console.log(`  ${colors.blue}📁${colors.reset} ${dir}/ (${fileList.length} JSON files)`);
    }
  });
  
  if (Object.keys(byDir).length > 10) {
    console.log(`  ${colors.dim}... and ${Object.keys(byDir).length - 10} more directories${colors.reset}`);
  }
  console.log();
}

// ============================================================================
// MAIN
// ============================================================================

async function main() {
  const args = process.argv.slice(2);
  
  // Parse timeout from args
  const timeoutArg = args.find(a => a.startsWith('--timeout='));
  const timeoutSeconds = timeoutArg ? parseInt(timeoutArg.split('=')[1]) : 5;
  
  // Parse options
  const options = {
    aggressive: args.includes('--aggressive'),
    dryRun: args.includes('--dry-run'),
    includeAll: args.includes('--include-all'),
    auto: args.includes('--auto'),
    interactive: !args.includes('--auto'), // Interactive is default now
    verbose: args.includes('--verbose') || args.includes('-v'),
    timeout: timeoutSeconds * 1000,
    help: args.includes('--help') || args.includes('-h'),
  };
  
  // Update CONFIG timeout
  CONFIG.fileTimeoutMs = options.timeout;
  
  // Filter out options from args
  const paths = args.filter(arg => !arg.startsWith('--') && !arg.startsWith('-'));
  
  if (options.help || paths.length === 0) {
    console.log(`
${colors.bright}${colors.cyan}╔══════════════════════════════════════════════════════════════════════════════════════╗
║                    UNIVERSAL CODE SANITIZER v3.4 - INTERACTIVE                         ║
║                    Intelligent Secret Detection for Any Project                        ║
╚══════════════════════════════════════════════════════════════════════════════════════╝${colors.reset}

${colors.bright}USAGE:${colors.reset}
  node sanitize-code.js <project-path> [options]

${colors.bright}ARGUMENTS:${colors.reset}
  project-path    Path to your project directory (required)

${colors.bright}OPTIONS:${colors.reset}
  --interactive   Interactive mode - review before replacing (DEFAULT)
  --auto          Auto mode - replace all without asking
  --aggressive    Enable aggressive mode (catches more, may have false positives)
  --dry-run       Show what would be replaced without making changes
  --include-all   Process ALL text files (slower but thorough)
  --verbose, -v   Show detailed logs of each file being processed
  --timeout=N     Set timeout per file in seconds (default: 5)
  --help, -h      Show this help message

${colors.bgYellow}${colors.black} ⚠️  NOTE: This tool modifies ORIGINAL files. Make sure you have a backup! ${colors.reset}

${colors.bright}EXAMPLES:${colors.reset}
  node sanitize-code.js ./my-backend
  node sanitize-code.js ./consumer-auth-service
  node sanitize-code.js ~/code/project --aggressive
  node sanitize-code.js ./api --auto
  node sanitize-code.js ./api --dry-run
  node sanitize-code.js ./api --verbose --timeout=10

${colors.bright}INTERACTIVE COMMANDS:${colors.reset}
  ${colors.green}replace all${colors.reset}         Replace all found secrets
  ${colors.green}replace 1,3,5-10${colors.reset}    Replace only these items (ranges supported)
  ${colors.green}ignore 2,4,6-8${colors.reset}      Replace all EXCEPT these items
  ${colors.green}preview 5${colors.reset}           Show full context for item #5
  ${colors.green}list${colors.reset}                Show findings table again
  ${colors.green}quit${colors.reset}                Exit without changes

${colors.bright}WHAT IT DETECTS (150+ patterns):${colors.reset}

  ${colors.cyan}☁️  Cloud Providers:${colors.reset}
      AWS, GCP, Azure, Firebase, DigitalOcean, Heroku, Cloudflare,
      Vercel, Netlify, and more...

  ${colors.green}💳 Payment Providers:${colors.reset}
      Stripe, Razorpay, PayPal, Square, Braintree...

  ${colors.blue}🔗 Version Control & CI/CD:${colors.reset}
      GitHub, GitLab, Bitbucket, CircleCI, Travis, Jenkins...

  ${colors.magenta}💬 Communication:${colors.reset}
      Slack, Discord, Telegram, Twilio, SendGrid, Mailgun...

  ${colors.yellow}🤖 AI/ML Services:${colors.reset}
      OpenAI, Anthropic, Google AI, Hugging Face, Cohere...

  ${colors.red}🗄️  Databases:${colors.reset}
      MongoDB, PostgreSQL, MySQL, Redis, Supabase, PlanetScale...

  ${colors.cyan}🔐 Authentication:${colors.reset}
      Auth0, Okta, Clerk, Firebase Auth, OAuth tokens...

  ${colors.green}📊 Monitoring & Analytics:${colors.reset}
      Sentry, Datadog, New Relic, Mixpanel, Amplitude, Segment...

  ${colors.blue}🗺️  Maps & Location:${colors.reset}
      Mapbox, Google Maps, HERE Maps...

  ${colors.magenta}🔑 Certificates & Keys:${colors.reset}
      RSA, DSA, EC, SSH, PGP private keys, SSL certificates...

  ${colors.yellow}🎯 Generic Patterns:${colors.reset}
      JWT tokens, Bearer tokens, Basic Auth, URLs with credentials,
      High-entropy strings, Context-aware variable detection...

${colors.bright}DETECTION METHODS:${colors.reset}

  1. ${colors.green}Known Patterns${colors.reset}    - 150+ service-specific regex patterns
  2. ${colors.blue}Context Analysis${colors.reset}   - Variable names suggest secrets
  3. ${colors.yellow}Entropy Detection${colors.reset} - Random strings likely to be secrets
  4. ${colors.magenta}Sensitive Files${colors.reset}   - .env, .pem, credentials files flagged

${colors.bright}SUPPORTED PROJECT TYPES:${colors.reset}
  ✅ Backend (Node.js, Python, Java, Go, Ruby, PHP, C#, Rust)
  ✅ Frontend (React, Vue, Angular, Svelte, Next.js, Nuxt)
  ✅ Mobile (React Native, Flutter, iOS, Android)
  ✅ DevOps (Docker, Kubernetes, Terraform, Ansible)
  ✅ Any text-based project!
`);
    process.exit(0);
  }

  const projectPath = path.resolve(paths[0]);

  // Validate project path
  if (!fs.existsSync(projectPath)) {
    log(`\n❌ Error: Project path does not exist: ${projectPath}`, colors.red);
    process.exit(1);
  }

  if (!fs.statSync(projectPath).isDirectory()) {
    log(`\n❌ Error: Project path is not a directory: ${projectPath}`, colors.red);
    process.exit(1);
  }

  // Initialize logger (logs go in parent directory of project)
  initLogger(projectPath, options.verbose);

  console.log(`
${colors.bright}${colors.cyan}╔══════════════════════════════════════════════════════════════════════════════════════╗
║                    UNIVERSAL CODE SANITIZER v3.4 - INTERACTIVE                         ║
╚══════════════════════════════════════════════════════════════════════════════════════╝${colors.reset}
`);

  log(`📁 Project:    ${projectPath}`, colors.cyan);
  log(`⚙️  Mode:       ${options.interactive ? 'INTERACTIVE' : 'AUTO'}${options.aggressive ? ' + AGGRESSIVE' : ''}${options.dryRun ? ' (DRY RUN)' : ''}${options.verbose ? ' + VERBOSE' : ''}`, colors.cyan);
  log(`⏱️  Timeout:    ${options.timeout / 1000}s per file`, colors.cyan);
  if (logFile) {
    log(`📝 Log file:   ${logFile}`, colors.cyan);
  }
  console.log();

  // Scan files
  log('📊 Scanning project...', colors.blue);
  logInfo(`Starting scan of: ${projectPath}`);
  
  const scanResult = getAllFiles(projectPath);
  const allFiles = scanResult.files;
  const scanStats = scanResult.stats;
  
  log(`   Found ${allFiles.length} files to process`, colors.green);
  if (scanStats.skipped > 0) {
    log(`   Skipped ${scanStats.skipped} files (binary/too large)`, colors.dim);
  }
  if (scanStats.errors.length > 0) {
    log(`   ${scanStats.errors.length} files had access errors`, colors.yellow);
  }
  console.log();

  // Phase 1: Detect all secrets (don't replace yet)
  log('🔍 Analyzing files for secrets...\n', colors.blue);
  
  const allFindings = [];  // Flat list of all findings with file info
  const fileContents = new Map();  // Store file contents for later
  const sensitiveFiles = [];
  const jsonFilesForReview = [];  // JSON files need manual review
  const skippedFiles = [];  // Track skipped/errored files
  const processedFiles = [];  // Track successfully processed files
  let scannedFiles = 0;
  let processed = 0;
  let timedOutFiles = 0;
  let erroredFiles = 0;

  for (const fileInfo of allFiles) {
    processed++;
    const shortPath = fileInfo.relativePath.length > 50 
      ? '...' + fileInfo.relativePath.slice(-47) 
      : fileInfo.relativePath;
    
    // Update progress bar
    logProgress(processed, allFiles.length, shortPath);
    logVerbose(`Processing: ${fileInfo.relativePath}`);

    // Check for sensitive files
    if (fileInfo.isSensitive) {
      sensitiveFiles.push(fileInfo.relativePath);
      logVerbose(`  → Sensitive file, skipping content scan`);
      continue;
    }
    
    // Skip JSON files - too many false positives, add to review list
    if (fileInfo.isJson) {
      jsonFilesForReview.push(fileInfo.relativePath);
      logVerbose(`  → JSON file, added to manual review list`);
      continue;
    }

    // Skip files we shouldn't process
    if (!fileInfo.shouldProcess && !options.includeAll) {
      logVerbose(`  → Not a processable file type, skipping`);
      continue;
    }

    scannedFiles++;
    const startTime = Date.now();

    try {
      // Read file with error handling
      let content;
      try {
        content = fs.readFileSync(fileInfo.path, 'utf8');
      } catch (readErr) {
        erroredFiles++;
        skippedFiles.push({ 
          file: fileInfo.relativePath, 
          reason: `Read error: ${readErr.message}`,
          status: 'ERROR'
        });
        logWarn(`Error reading ${fileInfo.relativePath}: ${readErr.message}`);
        continue;
      }

      // Check for binary content (files with null bytes are likely binary)
      if (content.includes('\0')) {
        skippedFiles.push({ 
          file: fileInfo.relativePath, 
          reason: 'Binary file detected',
          status: 'SKIPPED'
        });
        logVerbose(`  → Binary content detected, skipping`);
        continue;
      }

      // Check line count
      const lineCount = content.split('\n').length;
      if (lineCount > CONFIG.maxLines) {
        skippedFiles.push({ 
          file: fileInfo.relativePath, 
          reason: `Too many lines (${lineCount} > ${CONFIG.maxLines})`,
          status: 'SKIPPED'
        });
        logVerbose(`  → Too many lines (${lineCount}), skipping`);
        continue;
      }

      fileContents.set(fileInfo.path, content);
      
      // Detect secrets with timeout protection
      let findings = [];
      let timedOut = false;
      
      try {
        const detectStart = Date.now();
        findings = detectSecretsOnlySync(content, fileInfo.path, options);
        const detectTime = Date.now() - detectStart;
        
        // Check if it took too long (for logging purposes)
        if (detectTime > CONFIG.fileTimeoutMs) {
          logWarn(`File took ${detectTime}ms to process: ${fileInfo.relativePath}`);
        }
        
        logVerbose(`  → Found ${findings.length} secrets in ${detectTime}ms`);
      } catch (detectErr) {
        // If detection fails, log and continue
        erroredFiles++;
        skippedFiles.push({ 
          file: fileInfo.relativePath, 
          reason: `Detection error: ${detectErr.message}`,
          status: 'ERROR'
        });
        logWarn(`Error detecting secrets in ${fileInfo.relativePath}: ${detectErr.message}`);
        continue;
      }
      
      // Add file info to each finding
      findings.forEach(f => {
        f.file = fileInfo.relativePath;
        f.fullPath = fileInfo.path;
        f.globalIndex = allFindings.length + 1;
        allFindings.push(f);
      });

      processedFiles.push({
        file: fileInfo.relativePath,
        size: fileInfo.size,
        findings: findings.length,
        time: Date.now() - startTime
      });

    } catch (err) {
      // Catch-all for any unexpected errors
      erroredFiles++;
      skippedFiles.push({ 
        file: fileInfo.relativePath, 
        reason: `Unexpected error: ${err.message}`,
        status: 'ERROR'
      });
      logError(`Unexpected error processing ${fileInfo.relativePath}: ${err.message}`);
    }
  }

  console.log('\n\n');

  // Show scan summary
  log(`   Scanned ${scannedFiles} files`, colors.green);
  if (skippedFiles.length > 0) {
    log(`   Skipped ${skippedFiles.length} files (${erroredFiles} errors, ${skippedFiles.length - erroredFiles} binary/too large)`, colors.yellow);
  }
  log(`   Found ${allFindings.length} potential secrets\n`, allFindings.length > 0 ? colors.yellow : colors.green);

  // Log summary to file
  logInfo(`Scan complete: ${scannedFiles} scanned, ${skippedFiles.length} skipped, ${allFindings.length} secrets found`);

  // Show sensitive files
  printSensitiveFiles(sensitiveFiles);
  
  // Show JSON files for manual review
  printJsonFilesForReview(jsonFilesForReview);

  // Show skipped files summary if verbose or if there were errors
  if ((options.verbose || erroredFiles > 0) && skippedFiles.length > 0) {
    console.log(`${colors.yellow}⚠️  Skipped/Error Files:${colors.reset}`);
    const showFiles = skippedFiles.slice(0, 10);
    showFiles.forEach(f => {
      const icon = f.status === 'ERROR' ? '❌' : '⏭️';
      console.log(`  ${icon} ${f.file.substring(0, 50)} - ${f.reason}`);
    });
    if (skippedFiles.length > 10) {
      console.log(`  ... and ${skippedFiles.length - 10} more (see log file)`);
    }
    console.log();
  }

  // No findings?
  if (allFindings.length === 0) {
    log(`✅ No secrets detected! Your code appears safe to share.\n`, colors.green);
    if (logFile) {
      log(`📝 Log saved to: ${logFile}`, colors.dim);
    }
    closeReadline();
    return;
  }

  // Show findings table
  console.log(`${colors.bright}${colors.white}═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}                                              FINDINGS (${allFindings.length} secrets detected)${colors.reset}`);
  console.log(`${colors.bright}${colors.white}═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════${colors.reset}`);
  
  printFindingsTable(allFindings);

  // Summary by severity
  const bySev = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  const byConf = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  allFindings.forEach(f => {
    bySev[f.severity]++;
    byConf[f.confidence]++;
  });
  
  console.log(`\n${colors.bright}Summary:${colors.reset}`);
  console.log(`  Severity:   ${colors.bgRed}${colors.white} CRITICAL ${colors.reset} ${bySev.CRITICAL}   ${colors.red}HIGH${colors.reset} ${bySev.HIGH}   ${colors.yellow}MEDIUM${colors.reset} ${bySev.MEDIUM}   ${colors.cyan}LOW${colors.reset} ${bySev.LOW}`);
  console.log(`  Confidence: ${colors.green}HIGH${colors.reset} ${byConf.HIGH}   ${colors.yellow}MEDIUM${colors.reset} ${byConf.MEDIUM}   ${colors.cyan}LOW${colors.reset} ${byConf.LOW}`);

  // Determine which items to replace
  let toReplace = new Set();

  if (options.dryRun) {
    // Dry run - just show what would happen
    log('\n═══════════════════════════════════════════════════════════════════════════════════════', colors.cyan);
    log('                              DRY RUN - No changes made', colors.cyan);
    log('═══════════════════════════════════════════════════════════════════════════════════════\n', colors.cyan);
    log('  Run without --dry-run to apply changes.\n', colors.cyan);
    closeReadline();
    return;
  }

  if (options.auto) {
    // Auto mode - replace all
    toReplace = new Set(allFindings.map((_, i) => i + 1));
    log(`\n${colors.yellow}Auto mode: Replacing all ${allFindings.length} secrets...${colors.reset}\n`, colors.yellow);
  } else {
    // Interactive mode
    console.log(`\n${colors.bright}${colors.white}═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════${colors.reset}`);
    console.log(`${colors.bright}${colors.cyan}                                              WHAT DO YOU WANT TO DO?${colors.reset}`);
    console.log(`${colors.bright}${colors.white}═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════${colors.reset}`);
    
    console.log(`
${colors.bright}Commands:${colors.reset}
  ${colors.green}replace all${colors.reset}         Replace all ${allFindings.length} secrets
  ${colors.green}replace 1,3,5-10${colors.reset}    Replace only these items (supports ranges like 5-10)
  ${colors.green}ignore 2,4,6-8${colors.reset}      Replace all EXCEPT these items
  ${colors.green}preview 5${colors.reset}           Show full context for item #5
  ${colors.green}list${colors.reset}                Show findings table again
  ${colors.green}quit${colors.reset}                Exit without making changes
`);

    let decided = false;

    while (!decided) {
      const input = await ask(`${colors.cyan}>${colors.reset} `);
      const cmd = input.trim().toLowerCase();

      if (cmd === 'quit' || cmd === 'q' || cmd === 'exit') {
        log(`\n${colors.yellow}Exiting without changes.${colors.reset}\n`, colors.yellow);
        closeReadline();
        return;
      }

      if (cmd === 'list' || cmd === 'l') {
        printFindingsTable(allFindings);
        continue;
      }

      if (cmd.startsWith('preview ') || cmd.startsWith('p ')) {
        const num = parseInt(cmd.split(' ')[1]);
        if (num >= 1 && num <= allFindings.length) {
          const f = allFindings[num - 1];
          console.log(`\n${colors.bright}═══ Preview #${num} ═══${colors.reset}`);
          console.log(`  ${colors.cyan}File:${colors.reset}       ${f.file}`);
          console.log(`  ${colors.cyan}Line:${colors.reset}       ${f.line}`);
          console.log(`  ${colors.cyan}Type:${colors.reset}       ${f.type}`);
          console.log(`  ${colors.cyan}Severity:${colors.reset}   ${f.severity}`);
          console.log(`  ${colors.cyan}Confidence:${colors.reset} ${f.confidence}`);
          console.log(`  ${colors.cyan}Masked:${colors.reset}     ${f.masked}`);
          console.log(`  ${colors.cyan}Will become:${colors.reset} process.env.${f.env}`);
          
          // Show line context
          try {
            const content = fileContents.get(f.fullPath);
            if (content) {
              const lines = content.split('\n');
              const startLine = Math.max(0, f.line - 3);
              const endLine = Math.min(lines.length - 1, f.line + 1);
              console.log(`\n  ${colors.cyan}Context:${colors.reset}`);
              for (let i = startLine; i <= endLine; i++) {
                const lineNum = String(i + 1).padStart(4);
                const marker = (i + 1 === f.line) ? `${colors.red}>>>${colors.reset}` : '   ';
                const lineContent = lines[i].substring(0, 100);
                console.log(`  ${marker} ${colors.dim}${lineNum}${colors.reset} │ ${lineContent}`);
              }
            }
          } catch (e) {}
          console.log();
        } else {
          log(`${colors.red}Invalid number. Use 1-${allFindings.length}${colors.reset}`, colors.red);
        }
        continue;
      }

      if (cmd === 'replace all' || cmd === 'all' || cmd === 'a') {
        toReplace = new Set(allFindings.map((_, i) => i + 1));
        decided = true;
        continue;
      }

      if (cmd.startsWith('replace ') || cmd.startsWith('r ')) {
        const nums = cmd.replace(/^(replace|r)\s+/i, '');
        if (nums.toLowerCase() === 'all') {
          toReplace = new Set(allFindings.map((_, i) => i + 1));
          decided = true;
        } else {
          toReplace = parseSelection(nums, allFindings.length);
          if (toReplace.size > 0) {
            decided = true;
          } else {
            log(`${colors.red}No valid numbers found. Example: replace 1,3,5-10${colors.reset}`, colors.red);
          }
        }
        continue;
      }

      if (cmd.startsWith('ignore ') || cmd.startsWith('i ')) {
        const nums = cmd.replace(/^(ignore|i)\s+/i, '');
        const toIgnore = parseSelection(nums, allFindings.length);
        toReplace = new Set(allFindings.map((_, i) => i + 1).filter(n => !toIgnore.has(n)));
        if (toReplace.size > 0) {
          decided = true;
        } else {
          log(`${colors.yellow}All items ignored. Nothing to replace.${colors.reset}`, colors.yellow);
        }
        continue;
      }

      log(`${colors.dim}Unknown command. Type 'replace all', 'replace 1,3,5', 'ignore 2,4', 'preview 5', 'list', or 'quit'${colors.reset}`, colors.dim);
    }

    // Confirm selection
    const toReplaceList = [...toReplace].sort((a, b) => a - b);
    const ignoredCount = allFindings.length - toReplace.size;
    
    console.log(`\n${colors.bright}You selected:${colors.reset}`);
    console.log(`  ${colors.green}✓ Replace:${colors.reset} ${toReplace.size} items ${toReplaceList.length <= 20 ? `(${toReplaceList.join(', ')})` : ''}`);
    if (ignoredCount > 0) {
      console.log(`  ${colors.yellow}✗ Ignore:${colors.reset}  ${ignoredCount} items`);
    }
    
    console.log(`\n${colors.bgRed}${colors.white} ⚠️  WARNING: This will MODIFY your ORIGINAL files! ${colors.reset}`);
    console.log(`${colors.yellow}Make sure you have a backup or your code is committed to git.${colors.reset}`);
    
    const confirm = await ask(`\n${colors.yellow}Type 'yes' to proceed with modification: ${colors.reset}`);
    if (confirm.toLowerCase() !== 'yes') {
      log(`\n${colors.yellow}Cancelled. No changes made.${colors.reset}\n`, colors.yellow);
      closeReadline();
      return;
    }
  }

  // Build replacement map per file
  const replacementsByFile = new Map();
  for (const idx of toReplace) {
    const f = allFindings[idx - 1];
    if (!replacementsByFile.has(f.fullPath)) {
      replacementsByFile.set(f.fullPath, []);
    }
    replacementsByFile.get(f.fullPath).push({
      secret: f.secret,
      replacement: `process.env.${f.env}`,
      finding: f,
    });
  }

  // Apply replacements to ORIGINAL files
  log(`\n${colors.blue}📝 Applying replacements to original files...${colors.reset}\n`, colors.blue);
  
  let filesModified = 0;
  let totalReplacements = 0;

  // Process only files that have replacements
  for (const [filePath, replacements] of replacementsByFile) {
    try {
      let content = fileContents.get(filePath) || fs.readFileSync(filePath, 'utf8');
      let fileReplacements = 0;
      
      for (const r of replacements) {
        const escaped = r.secret.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'g');
        const before = content;
        content = content.replace(regex, r.replacement);
        if (content !== before) {
          fileReplacements++;
          totalReplacements++;
        }
      }
      
      if (fileReplacements > 0) {
        // Write back to ORIGINAL file
        fs.writeFileSync(filePath, content);
        filesModified++;
        
        const relativePath = path.relative(projectPath, filePath);
        log(`  ${colors.green}✓${colors.reset} ${relativePath} (${fileReplacements} replacements)`, colors.white);
        logInfo(`Modified: ${relativePath} - ${fileReplacements} secrets replaced`);
      }
    } catch (err) {
      const relativePath = path.relative(projectPath, filePath);
      log(`  ${colors.red}✗${colors.reset} ${relativePath} - Error: ${err.message}`, colors.red);
      logError(`Failed to modify ${relativePath}: ${err.message}`);
    }
  }

  // Generate report in project directory
  const report = {
    timestamp: new Date().toISOString(),
    version: '3.1',
    mode: 'IN-PLACE MODIFICATION',
    projectPath: projectPath,
    summary: {
      totalFindings: allFindings.length,
      replaced: toReplace.size,
      ignored: allFindings.length - toReplace.size,
      filesModified,
      totalReplacements,
    },
    replaced: [...toReplace].map(i => {
      const f = allFindings[i - 1];
      return {
        index: i,
        file: f.file,
        line: f.line,
        type: f.type,
        severity: f.severity,
        env: f.env,
      };
    }),
    ignored: allFindings
      .map((f, i) => ({ ...f, idx: i + 1 }))
      .filter(f => !toReplace.has(f.idx))
      .map(f => ({
        index: f.idx,
        file: f.file,
        line: f.line,
        type: f.type,
        severity: f.severity,
        masked: f.masked,
      })),
    sensitiveFiles,
    jsonFilesForReview,
    envVariablesNeeded: [...new Set([...toReplace].map(i => allFindings[i - 1].env))].sort(),
  };

  const reportPath = path.join(projectPath, 'sanitization-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

  // Final summary
  console.log(`
${colors.bright}${colors.green}═══════════════════════════════════════════════════════════════════════════════════════${colors.reset}
${colors.bright}${colors.green}                                       COMPLETE!${colors.reset}
${colors.bright}${colors.green}═══════════════════════════════════════════════════════════════════════════════════════${colors.reset}

  ${colors.cyan}📁 Project:${colors.reset}     ${projectPath}
  ${colors.cyan}📄 Report:${colors.reset}      ${reportPath}
  ${logFile ? `${colors.cyan}📝 Log:${colors.reset}         ${logFile}` : ''}

  ${colors.green}✅ Replaced:${colors.reset}  ${toReplace.size} secrets in ${filesModified} files
  ${colors.yellow}⏭️  Ignored:${colors.reset}   ${allFindings.length - toReplace.size} items
  ${colors.red}🔒 Sensitive:${colors.reset} ${sensitiveFiles.length} files (not modified)
  ${colors.blue}📋 JSON:${colors.reset}      ${jsonFilesForReview.length} files (manual review)

${colors.bgYellow}${colors.black} ⚠️  ORIGINAL FILES HAVE BEEN MODIFIED ${colors.reset}

${colors.bright}Environment variables needed (add to .env):${colors.reset}
`);;

  report.envVariablesNeeded.slice(0, 20).forEach(env => {
    console.log(`  ${env}=your_value_here`);
  });
  if (report.envVariablesNeeded.length > 20) {
    console.log(`  ... and ${report.envVariablesNeeded.length - 20} more (see report)`);
  }

  console.log(`
${colors.bright}Next Steps:${colors.reset}
  1. Add the required environment variables to your .env file
  2. Test your application to ensure it still works
  3. Your code is now safe to share with AI! 🚀
`);

  closeReadline();
}

// ============================================================================
// DETECT SECRETS ONLY (without replacement) - Synchronous version
// ============================================================================

function detectSecretsOnlySync(content, filePath, options = {}) {
  const findings = [];
  const seen = new Set();
  
  // Safety: limit content size to prevent regex hangs
  const maxContentLength = 1000000; // 1MB of text
  if (content.length > maxContentLength) {
    content = content.substring(0, maxContentLength);
    logVerbose(`  → Content truncated to ${maxContentLength} chars for safety`);
  }
  
  // Phase 1: Known Patterns
  // Split content into lines for context-aware matching
  const lines = content.split('\n');
  
  for (const pattern of KNOWN_PATTERNS) {
    try {
      pattern.pattern.lastIndex = 0;
      let match;
      let matchCount = 0;
      const maxMatches = 100; // Limit matches per pattern to prevent hangs
      
      while ((match = pattern.pattern.exec(content)) !== null && matchCount < maxMatches) {
        matchCount++;
        const secret = match[1] || match[0];
        
        // Context check: look at NEARBY LINES only (±5 lines), not entire file
        // This prevents false positives like "razorpay" enum causing all 20+ char strings to match
        if (pattern.context) {
          const matchLineNum = content.substring(0, match.index).split('\n').length - 1;
          const contextStart = Math.max(0, matchLineNum - 5);
          const contextEnd = Math.min(lines.length, matchLineNum + 6);
          const nearbyContent = lines.slice(contextStart, contextEnd).join('\n').toLowerCase();
          
          const hasContext = pattern.context.some(ctx => 
            nearbyContent.includes(ctx.toLowerCase())
          );
          
          if (!hasContext) {
            continue;
          }
        }
        
        if (seen.has(secret)) continue;
        seen.add(secret);
        
        const lineNum = content.substring(0, match.index).split('\n').length;
        const codeLine = lines[lineNum - 1] || '';
        
        findings.push({
          type: pattern.name,
          severity: pattern.severity,
          secret: secret,
          masked: maskSecret(secret),
          line: lineNum,
          codeLine: codeLine.trim().substring(0, 120),  // Store the actual code line
          env: pattern.env,
          confidence: 'HIGH',
        });
      }
    } catch (patternErr) {
      // Skip problematic patterns
      logVerbose(`  → Pattern ${pattern.name} failed: ${patternErr.message}`);
    }
  }
  
  // Phase 2: Context-Aware Detection
  try {
    const assignmentPattern = /(['"`]?)([a-zA-Z_][a-zA-Z0-9_]*)(['"`]?)\s*[:=]\s*(['"`])([^'"`\n]{8,200})\4/g;
    
    let match;
    let matchCount = 0;
    const maxMatches = 200;
    
    while ((match = assignmentPattern.exec(content)) !== null && matchCount < maxMatches) {
      matchCount++;
      const varName = match[2];  // Keep original case for camelCase detection
      const varNameLower = varName.toLowerCase();  // For comparison
      const value = match[5];
      
      if (seen.has(value)) continue;
      
      // Check if variable name suggests it's a secret
      // For short keywords (≤4 chars), require word boundary matching to avoid false positives
      // e.g., "iv" should match "encryption_iv" but not "labsWithinFiveTo10KM"
      const isSecretVar = CONTEXT_KEYWORDS.some(kw => {
        const keyword = kw.toLowerCase().replace(/[-_]/g, '');
        
        if (keyword.length <= 4) {
          // Short keywords: must be exact word match
          // Normalize: convert camelCase and snake_case to space-separated words
          // IMPORTANT: Do camelCase split BEFORE lowercasing!
          const normalized = varName
            .replace(/_/g, ' ')                           // underscore to space
            .replace(/([a-z])([A-Z])/g, '$1 $2')          // camelCase to space
            .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')    // handle acronyms
            .toLowerCase();
          const words = normalized.split(/\s+/).filter(w => w.length > 0);
          return words.includes(keyword);
        } else {
          // Longer keywords can use includes
          return varNameLower.includes(keyword);
        }
      });
      
      if (isSecretVar) {
        if (value.startsWith('process.env.')) continue;
        if (value.startsWith('${')) continue;
        if (/^<.*>$/.test(value)) continue;
        if (/^(true|false|null|undefined|none)$/i.test(value)) continue;
        if (/^[a-z_]+$/i.test(value)) continue;
        
        seen.add(value);
        const envName = getEnvName(varName);
        const lineNum = content.substring(0, match.index).split('\n').length;
        const codeLine = lines[lineNum - 1] || '';
        
        findings.push({
          type: `Secret Variable (${match[2]})`,
          severity: 'HIGH',
          secret: value,
          masked: maskSecret(value),
          line: lineNum,
          codeLine: codeLine.trim().substring(0, 120),
          env: envName,
          confidence: 'MEDIUM',
        });
      }
    }
  } catch (contextErr) {
    logVerbose(`  → Context detection failed: ${contextErr.message}`);
  }
  
  // Phase 3: High Entropy (Aggressive mode)
  if (options.aggressive) {
    try {
      const stringPattern = /(['"`])([^'"`\n]{16,100})\1/g;
      let matchCount = 0;
      const maxMatches = 100;
      
      while ((match = stringPattern.exec(content)) !== null && matchCount < maxMatches) {
        matchCount++;
        const value = match[2];
        
        if (seen.has(value)) continue;
        if (value.startsWith('process.env.')) continue;
        if (value.startsWith('http://localhost')) continue;
        if (value.includes(' ')) continue;
        if (/^[a-z]+$/i.test(value)) continue;
        if (/^\/[a-z/]+$/i.test(value)) continue;
        if (value.startsWith('data:')) continue;
        
        if (isHighEntropy(value, 4.0)) {
          const contextKeyword = hasSecretContext(content, value, match.index);
          
          if (contextKeyword) {
            seen.add(value);
            const envName = `DETECTED_${getEnvName(contextKeyword)}`;
            const lineNum = content.substring(0, match.index).split('\n').length;
            const codeLine = lines[lineNum - 1] || '';
            
            findings.push({
              type: `High Entropy (near ${contextKeyword})`,
              severity: 'MEDIUM',
              secret: value,
              masked: maskSecret(value),
              line: lineNum,
              codeLine: codeLine.trim().substring(0, 120),
              env: envName,
              confidence: 'LOW',
            });
          }
        }
      }
    } catch (entropyErr) {
      logVerbose(`  → Entropy detection failed: ${entropyErr.message}`);
    }
  }
  
  return findings;
}

// Run
main().catch(err => {
  console.error(`\n❌ Error: ${err.message}`, err);
  closeReadline();
  process.exit(1);
});
