# Universal Code Sanitizer

[![Node.js Version](https://img.shields.io/badge/node-%3E%3D14.0.0-brightgreen)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

> **Intelligent secret detection and sanitization for any codebase.**

Automatically scan your code for hardcoded secrets, API keys, passwords, and sensitive credentials. Replace them with environment variable references through an interactive CLI experience.

---

## Features

- **150+ Detection Patterns** - Covers AWS, GCP, Azure, Stripe, OpenAI, Slack, and 100+ more services
- **4-Phase Detection Engine** - Known patterns, context analysis, entropy detection, and sensitive file identification
- **Interactive Mode** - Review and selectively replace secrets before making changes
- **Multi-Language Support** - Works with JavaScript, Python, Java, Go, Ruby, PHP, and 50+ file types
- **Smart False-Positive Reduction** - Word boundary matching, context validation, and confidence scoring
- **In-Place Modification** - Directly sanitizes your original files (with confirmation)
- **Comprehensive Reporting** - JSON reports, text logs, and environment variable templates

---

## Quick Start

```bash
# Clone the repository
git clone https://github.com/yourusername/code-sanitizer.git
cd code-sanitizer

# Run on your project
node sanitize-code.js /path/to/your/project
```

---

## Architecture Overview

```mermaid
graph TB
    subgraph Input["📁 Input Layer"]
        direction TB
        A[Project Directory] --> B[File Discovery]
        B --> C{File Filter}
        C -->|Process| D[Text Files]
        C -->|Skip| E[Binary/Lock Files]
        C -->|Flag| F[Sensitive Files<br/>.env, .pem, credentials]
    end

    subgraph Detection["🔍 Detection Engine"]
        direction TB
        D --> G[Phase 1: Known Patterns]
        D --> H[Phase 2: Context Analysis]
        D --> I[Phase 3: Entropy Detection]
        
        G --> J[High Confidence Matches]
        H --> K[Medium Confidence Matches]
        I --> L[Low Confidence Matches]
    end

    subgraph Analysis["⚖️ Analysis Layer"]
        direction TB
        J --> M[Confidence Scoring]
        K --> M
        L --> M
        M --> N[Severity Classification]
    end

    subgraph Interactive["🎮 Interactive CLI"]
        direction TB
        N --> O[Display Findings Table]
        O --> P{User Decision}
        P -->|replace all| Q[Replace Everything]
        P -->|replace 1,3,5| R[Selective Replace]
        P -->|ignore 2,4| S[Selective Ignore]
        P -->|preview 5| T[Show Context]
        P -->|quit| U[Exit Without Changes]
    end

    subgraph Output["📝 Output Layer"]
        direction TB
        Q --> V[Apply Replacements]
        R --> V
        S --> V
        V --> W[Modify Original Files]
        V --> X[Generate JSON Report]
        V --> Y[Create Log File]
        V --> Z[Environment Variable List]
    end

    style A fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style B fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style C fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style D fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style E fill:#f5f5f5,stroke:#666,stroke-width:2px,color:#000
    style F fill:#fff3cd,stroke:#856404,stroke-width:2px,color:#000
    style G fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style H fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style I fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style J fill:#d4edda,stroke:#155724,stroke-width:2px,color:#000
    style K fill:#fff3cd,stroke:#856404,stroke-width:2px,color:#000
    style L fill:#f8d7da,stroke:#721c24,stroke-width:2px,color:#000
    style M fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style N fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style O fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style P fill:#e2e3e5,stroke:#383d41,stroke-width:2px,color:#000
    style Q fill:#d4edda,stroke:#155724,stroke-width:2px,color:#000
    style R fill:#d1ecf1,stroke:#0c5460,stroke-width:2px,color:#000
    style S fill:#fff3cd,stroke:#856404,stroke-width:2px,color:#000
    style T fill:#d1ecf1,stroke:#0c5460,stroke-width:2px,color:#000
    style U fill:#f8d7da,stroke:#721c24,stroke-width:2px,color:#000
    style V fill:#ffffff,stroke:#333,stroke-width:2px,color:#000
    style W fill:#d4edda,stroke:#155724,stroke-width:2px,color:#000
    style X fill:#d1ecf1,stroke:#0c5460,stroke-width:2px,color:#000
    style Y fill:#e2e3e5,stroke:#383d41,stroke-width:2px,color:#000
    style Z fill:#fff3cd,stroke:#856404,stroke-width:2px,color:#000
```

---

## How It Works

### Phase 1: File Discovery

The sanitizer recursively scans your project directory, intelligently filtering:

| Category | Examples | Action |
|----------|----------|--------|
| **Skip Directories** | `node_modules`, `.git`, `dist`, `build` | Excluded entirely |
| **Skip Files** | `package-lock.json`, `.DS_Store` | Excluded |
| **Binary Files** | `.png`, `.pdf`, `.zip` | Excluded |
| **Process Files** | `.js`, `.py`, `.env`, `Dockerfile` | Scanned for secrets |
| **Sensitive Files** | `.env`, `.pem`, `credentials.json` | Flagged for manual review |

### Phase 2: Secret Detection (4-Phase Engine)

#### Phase 2a: Known Patterns (High Confidence)

150+ service-specific regex patterns detect secrets with distinctive formats:

```javascript
// AWS Access Key
AKIAIOSFODNN7EXAMPLE

// Stripe Secret Key
sk_live_51HxZ9l2eZvKYlo2C0xYvK3x

// GitHub Token
ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

// OpenAI API Key
sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

**Supported Services:**

| Category | Services |
|----------|----------|
| Cloud | AWS, GCP, Azure, Firebase, DigitalOcean, Heroku |
| Payments | Stripe, Razorpay, PayPal, Square, Braintree |
| Communication | Slack, Discord, Telegram, Twilio, SendGrid |
| AI/ML | OpenAI, Anthropic, Google AI, Hugging Face |
| Databases | MongoDB, PostgreSQL, Redis, Supabase |
| Auth | Auth0, Okta, Clerk, JWT tokens |
| VCS/CI | GitHub, GitLab, Bitbucket |

#### Phase 2b: Context-Aware Detection (Medium Confidence)

Detects secrets by analyzing variable names in assignments:

```javascript
// Detected: Variable name contains "password"
const db_password = "super_secret_123";

// Detected: Variable name contains "api_key"
let apiKey = "ak_live_xxxxxxxxxxxxx";

// Detected: Variable name contains "secret"
config.clientSecret = "cs_xxxxxxxxxxxxxxxxx";
```

**Context Keywords:**
- Authentication: `password`, `token`, `secret`, `auth`, `credential`
- API: `api_key`, `access_token`, `bearer`
- Database: `db_pass`, `connection_string`, `database_url`
- Cloud: `aws_secret`, `azure_key`, `firebase_key`

#### Phase 2c: Entropy Analysis (Low Confidence - Aggressive Mode)

Detects high-entropy strings that are likely secrets:

```javascript
// High entropy = likely secret
const encryptionKey = "a8f2k9m3p7q5r1s6t8u0v2w4x6y8z0a2";
```

Requires `--aggressive` flag due to higher false-positive rate.

#### Phase 2d: Sensitive File Detection

Flags files that commonly contain secrets for manual review:

- `.env`, `.env.local`, `.env.production`
- `*.pem`, `*.key`, `*.p12`
- `credentials.json`, `google-services.json`
- `id_rsa`, `known_hosts`

### Phase 3: Interactive Review

The sanitizer presents findings in a compact table:

```
  #    │ Sev  │ Conf │ File                        │ Line │ Type                     │ Code Preview
───────┼──────┼──────┼─────────────────────────────┼──────┼──────────────────────────┼────────────────────────────
     1 │ CRIT │ HIGH │ config/database.js          │   15 │ MongoDB Connection       │ uri: "mongodb+srv://user:pass@cluster..."
     2 │ HIGH │ HIGH │ src/api/stripe.js           │    8 │ Stripe Secret Key        │ const stripeKey = "sk_live_xxxxxxxxxxx"
     3 │ MED  │ MED  │ utils/auth.js               │   42 │ Secret Variable          │ jwtSecret: "my_super_secret_key_123"
```

**Available Commands:**

| Command | Description |
|---------|-------------|
| `replace all` | Replace all detected secrets |
| `replace 1,3,5-10` | Replace specific items (supports ranges) |
| `ignore 2,4,6-8` | Replace all except specified items |
| `preview 5` | Show full context for item #5 |
| `list` | Show findings table again |
| `quit` | Exit without making changes |

### Phase 4: Replacement & Reporting

When you confirm, the sanitizer:

1. **Replaces secrets** with `process.env.VARIABLE_NAME`
2. **Modifies original files** in-place
3. **Generates a JSON report** with all findings
4. **Creates a log file** for audit purposes
5. **Lists required environment variables**

---

## Usage

### Basic Usage

```bash
# Interactive mode (default)
node sanitize-code.js ./my-project

# Auto mode - replace all without asking
node sanitize-code.js ./my-project --auto

# Dry run - see what would be replaced
node sanitize-code.js ./my-project --dry-run

# Aggressive mode - catch more (may have false positives)
node sanitize-code.js ./my-project --aggressive

# Verbose logging
node sanitize-code.js ./my-project --verbose

# Custom timeout per file (default: 5 seconds)
node sanitize-code.js ./my-project --timeout=10
```

### Command Reference

```
Usage: node sanitize-code.js <project-path> [options]

Arguments:
  project-path    Path to your project directory (required)

Options:
  --interactive   Interactive mode - review before replacing (DEFAULT)
  --auto          Auto mode - replace all without asking
  --aggressive    Enable aggressive mode (catches more, may have false positives)
  --dry-run       Show what would be replaced without making changes
  --include-all   Process ALL text files (slower but thorough)
  --verbose, -v   Show detailed logs of each file being processed
  --timeout=N     Set timeout per file in seconds (default: 5)
  --help, -h      Show help message
```

---

## Detection Patterns

### Severity Levels

| Level | Description | Example |
|-------|-------------|---------|
| **CRITICAL** | Production credentials, private keys | AWS secret keys, Stripe live keys, RSA private keys |
| **HIGH** | API keys, access tokens | GitHub tokens, database URLs, JWT secrets |
| **MEDIUM** | Service-specific credentials | Firebase config, webhook URLs |
| **LOW** | Public/publishable keys | Stripe publishable keys |

### Confidence Levels

| Level | Method | Accuracy |
|-------|--------|----------|
| **HIGH** | Known regex patterns | ~99% - Very low false positives |
| **MEDIUM** | Context-aware detection | ~90% - Checks variable names |
| **LOW** | Entropy analysis | ~70% - May have false positives |

---

## Example Output

### Console Output

```
═══════════════════════════════════════════════════════════════════════════════════════
                                       COMPLETE!
═══════════════════════════════════════════════════════════════════════════════════════

  📁 Project:     /Users/dev/my-project
  📄 Report:      /Users/dev/my-project/sanitization-report.json
  📝 Log:         /Users/dev/sanitizer-log-2024-03-18T10-30-00-000Z.txt

  ✅ Replaced:    12 secrets in 5 files
  ⏭️  Ignored:    3 items
  🔒 Sensitive:   2 files (not modified)
  📋 JSON:        8 files (manual review)

⚠️  ORIGINAL FILES HAVE BEEN MODIFIED

Environment variables needed (add to .env):
  STRIPE_SECRET_KEY=your_value_here
  MONGODB_URI=your_value_here
  JWT_SECRET=your_value_here
  GITHUB_TOKEN=your_value_here
```

### JSON Report Structure

```json
{
  "timestamp": "2024-03-18T10:30:00.000Z",
  "version": "3.4",
  "mode": "IN-PLACE MODIFICATION",
  "summary": {
    "totalFindings": 15,
    "replaced": 12,
    "ignored": 3,
    "filesModified": 5,
    "totalReplacements": 12
  },
  "replaced": [
    {
      "index": 1,
      "file": "config/database.js",
      "line": 15,
      "type": "MongoDB Connection String",
      "severity": "CRITICAL",
      "env": "MONGODB_URI"
    }
  ],
  "envVariablesNeeded": [
    "STRIPE_SECRET_KEY",
    "MONGODB_URI",
    "JWT_SECRET"
  ]
}
```

---

## Supported Project Types

| Type | Examples |
|------|----------|
| **Backend** | Node.js, Python, Java, Go, Ruby, PHP, C#, Rust |
| **Frontend** | React, Vue, Angular, Svelte, Next.js, Nuxt |
| **Mobile** | React Native, Flutter, iOS, Android |
| **DevOps** | Docker, Kubernetes, Terraform, Ansible |
| **Any** | Any text-based project with code files |

---

## Safety Features

1. **Interactive Confirmation** - Review all findings before any changes
2. **Dry Run Mode** - Preview changes without modifying files
3. **Backup Recommendation** - Warning to commit to git before running
4. **Sensitive File Protection** - `.env` and key files are flagged, not modified
5. **Timeout Protection** - Skips files that take too long to process
6. **Binary File Detection** - Automatically skips binary files
7. **Word Boundary Matching** - Prevents false positives (e.g., "iv" in "Five" won't match)

---

## Best Practices

1. **Always commit your code** before running the sanitizer
2. **Review the findings table** carefully before confirming
3. **Use `--dry-run`** first on unfamiliar codebases
4. **Check sensitive files manually** - they're flagged but not processed
5. **Test your application** after sanitization to ensure it still works
6. **Add the generated env variables** to your `.env` file

---

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

### Adding New Detection Patterns

To add a new secret pattern, edit the `KNOWN_PATTERNS` array in `sanitize-code.js`:

```javascript
{
  name: 'Service Name Secret',
  pattern: /\b(prefix_[a-z0-9]{32})\b/g,
  severity: 'CRITICAL',  // CRITICAL, HIGH, MEDIUM, LOW
  env: 'SERVICE_SECRET_KEY'
}
```

---

## License

MIT License - see [LICENSE](LICENSE) file for details.

---

## Changelog

### v3.4
- Added code preview in findings table
- Fixed word boundary matching for short keywords
- Improved compact table format

### v3.3
- Removed generic alphanumeric patterns to reduce false positives
- Added context-aware matching for nearby lines only

### v3.2
- Fixed context matching to check nearby lines (±5) instead of entire file
- JSON files now skipped and listed for manual review

### v3.1
- Added real-time logging
- Added timeout protection (5 seconds per file)
- Added verbose mode

---

## Author

Created for developers who need to safely share code without exposing secrets.

---

**⚠️ Disclaimer:** This tool modifies original files. Always ensure you have a backup or your code is committed to version control before running.
