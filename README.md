# Universal Code Sanitizer

[![Node.js](https://img.shields.io/badge/node-%3E%3D14.0.0-brightgreen)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Version](https://img.shields.io/badge/version-3.4.0-orange)](CHANGELOG.md)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](docs/contributing.md)

> Scan any codebase for hardcoded secrets, API keys, and credentials — then replace them with environment variable references through an interactive CLI.

No dependencies. No configuration. Just point it at a folder.

---

## How It Works

```mermaid
flowchart TB
    IN["📁  Your Codebase"]

    subgraph SCAN["  File Discovery & Filter  "]
        direction TB
        S1["Recursively scan files"] --> S2{Classify}
        S2 -- binary / lock files --> S3["⊘  Excluded"]
        S2 -- .env · .pem · credentials --> S4["⚑  Flagged for manual review"]
        S2 -- source / config files --> S5["✓  Queue for analysis"]
    end

    subgraph DETECT["  4-Phase Detection Engine  "]
        direction TB
        D1["① Known Patterns\n150+ service-specific regex\nAWS · Stripe · GitHub · OpenAI …"]
        D2["② Context Analysis\nVariable name heuristics\npassword · api_key · secret …"]
        D3["③ Entropy Detection\nStatistical randomness test\n--aggressive flag required"]
        D4["Confidence  ×  Severity\nHIGH / MED / LOW  ×  CRIT / HIGH / MED / LOW"]
        D1 & D2 & D3 --> D4
    end

    subgraph CLI["  Interactive Review  "]
        direction TB
        T["Findings table with masked previews"] --> CMD{Your command}
        CMD -- "replace all" --> R1["Replace everything"]
        CMD -- "replace 1,3,5-8" --> R2["Selective replace"]
        CMD -- "ignore 2,4" --> R3["Replace all except …"]
        CMD -- "preview 5" --> R4["Inspect full context"]
        CMD -- "quit" --> R5["Exit — no changes"]
    end

    subgraph OUT["  Output  "]
        direction TB
        O1["✅  Source files modified in-place"]
        O2["📄  sanitization-report.json"]
        O3["📋  .env variable template"]
        O4["📝  Audit log"]
    end

    IN --> SCAN
    S5 --> DETECT
    D4 --> CLI
    R1 & R2 & R3 --> OUT
```

---

## Quick Start

```bash
# Install globally
npm install -g universal-code-sanitizer

# Dry run first — no files are changed
sanitize-code /path/to/your/project --dry-run

# Interactive scan
sanitize-code /path/to/your/project
```

> **Always commit your code** before running the sanitizer so you can revert if needed.

---

## Features

| | |
|---|---|
| 🔍 **150+ detection patterns** | AWS, GCP, Azure, Stripe, OpenAI, GitHub, Slack, and more |
| 🧠 **4-phase engine** | Pattern matching → context analysis → entropy → file flagging |
| 💬 **Interactive CLI** | Review every finding before a single file is touched |
| 🌐 **Language-agnostic** | JS, Python, Go, Java, Ruby, PHP, Dockerfile, and 50+ types |
| 🎯 **Precision tuning** | Word-boundary matching and confidence scoring reduce false positives |
| 📦 **Zero dependencies** | Pure Node.js — no npm install needed |

---

## CLI Reference

```
Usage: sanitize-code <project-path> [options]

Options:
  --dry-run       Show findings without modifying any files
  --auto          Replace all secrets without prompting
  --aggressive    Enable entropy detection (higher recall, more false positives)
  --include-all   Process every text file, not just known code extensions
  --verbose, -v   Print per-file processing logs
  --timeout=N     Per-file timeout in seconds (default: 5)
  --help, -h      Show help
```

### Interactive commands

| Command | Action |
|---------|--------|
| `replace all` | Replace every detected secret |
| `replace 1,3,5-10` | Replace specific items (ranges supported) |
| `ignore 2,4,6-8` | Replace all except listed items |
| `preview 5` | Show full file context around item #5 |
| `list` | Redisplay the findings table |
| `quit` | Exit without changes |

---

## Detection Coverage

| Category | Services |
|----------|----------|
| Cloud | AWS, GCP, Azure, Firebase, DigitalOcean, Heroku |
| Payments | Stripe, Razorpay, PayPal, Square, Braintree |
| Communication | Slack, Discord, Telegram, Twilio, SendGrid |
| AI / ML | OpenAI, Anthropic, Google AI, Hugging Face |
| Databases | MongoDB, PostgreSQL, Redis, Supabase |
| Auth | Auth0, Okta, Clerk, JWT |
| VCS / CI | GitHub, GitLab, Bitbucket |

---

## Documentation

| | |
|---|---|
| [Getting Started](docs/getting-started.md) | Installation, prerequisites, first run |
| [Architecture Overview](docs/architecture-overview.md) | System design and component diagrams |
| [Command Reference](docs/command-reference.md) | Every CLI flag explained |
| [Interactive CLI Guide](docs/interactive-cli-guide.md) | Full walkthrough with examples |
| [Configuration](docs/configuration.md) | Customisation and advanced settings |
| [Security & Safety](docs/security-and-safety.md) | Safety model and recommendations |
| [Troubleshooting](docs/troubleshooting.md) | Common issues and solutions |
| [Detection Methods →](docs/detection-methods/) | Deep dives on each detection phase |
| [Contributing](docs/contributing.md) | Dev setup and contribution guide |

---

## Contributing

Pull requests are welcome. See [docs/contributing.md](docs/contributing.md) for development setup, code style, and how to add new detection patterns.

---

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

---

## License

MIT — see [LICENSE](LICENSE).

---

> **Note:** This tool only modifies files after your explicit confirmation in the interactive prompt. No file is changed without your approval — but as a safety net, ensure your code is committed to version control before running.
