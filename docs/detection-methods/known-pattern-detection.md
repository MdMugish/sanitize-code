# Known Pattern Detection

<cite>
**Referenced Files in This Document**
- [sanitize-code.js](file://sanitize-code.js)
- [README.md](file://README.md)
- [package.json](file://package.json)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)

## Introduction
This document explains the known pattern detection phase (Phase 1) of the Universal Code Sanitizer. It focuses on how the 150+ service-specific regex patterns identify hardcoded secrets by leveraging distinctive formatting rather than generic alphanumeric sequences. The document covers pattern structure, distinctive strategies that reduce false positives, matching algorithm behavior, word boundary enforcement, context requirements, and the severity classification system.

## Project Structure
The sanitizer is a single-file Node.js application that implements a four-phase detection pipeline. Phase 1 (known patterns) is implemented in the KNOWN_PATTERNS array and the sanitizeContent/detectSecretsOnlySync functions.

```mermaid
graph TB
A["sanitize-code.js"] --> B["KNOWN_PATTERNS array"]
A --> C["sanitizeContent()"]
A --> D["detectSecretsOnlySync()"]
A --> E["CONFIG constants"]
A --> F["CONTEXT_KEYWORDS"]
A --> G["SENSITIVE_FILE_PATTERNS"]
A --> H["Logging & Utilities"]
```

**Diagram sources**
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)

**Section sources**
- [sanitize-code.js:1-120](file://sanitize-code.js#L1-L120)
- [README.md:37-117](file://README.md#L37-L117)

## Core Components
- KNOWN_PATTERNS: A curated collection of 150+ regex patterns grouped by service category (cloud providers, payment providers, communication, databases, authentication, monitoring, maps, certificates, and generic patterns). Each pattern includes:
  - name: Human-readable identifier
  - pattern: Regex with word boundaries and distinctive formats
  - severity: CRITICAL/HIGH/MEDIUM/LOW
  - env: Environment variable name to replace the secret with
  - context: Optional keywords to require nearby context
  - isFile: Optional flag indicating file-based detection
- sanitizeContent(): Executes Phase 1 scanning and collects findings with confidence HIGH.
- detectSecretsOnlySync(): Synchronous variant used during interactive scanning to collect findings without applying replacements.

Key distinctive strategies:
- Distinctive prefixes/suffixes: e.g., AKIA, AIza, ghp_, ==, NRAL, sk_live_
- Special characters: base64-like characters (/+=), dashes (UUIDs), dots (JWTs)
- Specific formats: connection strings, URLs with credentials
- Context gating: Many patterns require nearby context keywords to avoid generic matches

**Section sources**
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)

## Architecture Overview
The known pattern detection integrates with the broader four-phase detection engine. Phase 1 runs first, identifying high-confidence matches using service-specific regexes. The results feed into the analysis layer for confidence scoring and severity classification, then into the interactive CLI for user review.

```mermaid
sequenceDiagram
participant Scanner as "File Scanner"
participant Detector as "sanitizeContent()"
participant Patterns as "KNOWN_PATTERNS"
participant Analyzer as "Analysis Layer"
participant CLI as "Interactive CLI"
Scanner->>Detector : "Scan file content"
Detector->>Patterns : "Iterate patterns with exec()"
Patterns-->>Detector : "Matched secrets with metadata"
Detector->>Analyzer : "Findings with HIGH confidence"
Analyzer-->>CLI : "Severity classification"
CLI-->>CLI : "User selects replacements"
```

**Diagram sources**
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)

## Detailed Component Analysis

### Pattern Structure and Metadata
Each pattern object defines:
- name: Descriptive label for reporting
- pattern: Compiled regex with global flag and word boundaries where applicable
- severity: CRITICAL/HIGH/MEDIUM/LOW
- env: Environment variable name used for replacement
- context: Optional array of keywords; when present, the match requires nearby context
- isFile: Optional flag for file-based detections (e.g., service account JSON)

Distinctive characteristics enforced by patterns:
- Prefixes/suffixes: AKIA, AIza, ghp_, ==, NRAL, sk_live_
- Special characters: base64-like characters (/+=), dashes, dots
- Unique formats: connection strings, URLs with credentials
- Length constraints: tailored to service-specific lengths

**Section sources**
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)

### Matching Algorithm and Word Boundary Enforcement
- Global regex execution: Each pattern is executed globally against content to find all matches.
- Word boundary enforcement: Many patterns use word boundaries to avoid matching inside longer identifiers (e.g., “iv” in “Five”).
- Short keyword handling: For keywords ≤4 characters, exact word boundary matching is enforced by splitting camelCase/snake_case before comparison.
- Context gating: When a pattern specifies context, the match is validated by checking nearby lines (±5) rather than entire file content.

```mermaid
flowchart TD
Start(["Start Pattern Match"]) --> Exec["Execute pattern.exec(content)"]
Exec --> Found{"Match Found?"}
Found --> |No| End(["Done"])
Found --> |Yes| CheckContext["Check context requirement"]
CheckContext --> HasContext{"Context Present?"}
HasContext --> |No| Skip["Skip Match"]
HasContext --> |Yes| AddFinding["Add Finding with HIGH Confidence"]
AddFinding --> Next["Continue Loop"]
Skip --> Next
Next --> Exec
```

**Diagram sources**
- [sanitize-code.js:1040-1069](file://sanitize-code.js#L1040-L1069)
- [sanitize-code.js:2136-2185](file://sanitize-code.js#L2136-L2185)

**Section sources**
- [sanitize-code.js:1088-1105](file://sanitize-code.js#L1088-L1105)
- [sanitize-code.js:2204-2224](file://sanitize-code.js#L2204-L2224)

### Context Requirements and Near-Line Validation
- Context-aware patterns: Many patterns include a context array. During detection, the algorithm checks ±5 lines around the match for any context keyword.
- Assignment detection: Beyond known patterns, the system detects variable assignments where the variable name suggests a secret (e.g., password, api_key), enforcing word boundaries for short keywords.

```mermaid
flowchart TD
A["Match Found"] --> B["Compute Match Line"]
B --> C["Define ±5 Line Window"]
C --> D["Extract Nearby Lines"]
D --> E{"Any Context Keyword?"}
E --> |Yes| F["Accept Match"]
E --> |No| G["Reject Match"]
```

**Diagram sources**
- [sanitize-code.js:2147-2162](file://sanitize-code.js#L2147-L2162)
- [sanitize-code.js:1047-1052](file://sanitize-code.js#L1047-L1052)

**Section sources**
- [sanitize-code.js:1075-1128](file://sanitize-code.js#L1075-L1128)
- [sanitize-code.js:2187-2252](file://sanitize-code.js#L2187-L2252)

### Severity Classification and Confidence Scoring
- Severity levels:
  - CRITICAL: Production credentials, private keys, database URLs
  - HIGH: API keys, access tokens, JWT secrets
  - MEDIUM: Service-specific credentials, webhook URLs
  - LOW: Public/publishable keys
- Confidence scoring:
  - Known patterns: HIGH confidence (~99% false positive reduction)
  - Context-aware detection: MEDIUM confidence
  - Entropy-based detection: LOW confidence (only with aggressive mode)

**Section sources**
- [README.md:482-498](file://README.md#L482-L498)
- [sanitize-code.js:1060-1067](file://sanitize-code.js#L1060-L1067)
- [sanitize-code.js:2170-2179](file://sanitize-code.js#L2170-L2179)

### Distinctive Pattern Strategy Examples
- Cloud providers:
  - AWS: Uses prefixes (AKIA) and base64-like suffixs (/+=) to avoid generic matches
  - Azure: Requires distinctive == suffix for storage keys
  - Google Cloud: Uses AIza prefix and service account JSON detection
- Payment providers:
  - Stripe: Uses sk_live_/sk_test_ prefixes
  - Square: Uses sq0atp- prefix for access tokens
- Authentication services:
  - GitHub: Uses ghp_/gho_/ghu_/ghr_/github_pat_ prefixes
  - GitLab: Uses glpat- prefix
- Database connection strings:
  - MongoDB, PostgreSQL, MySQL, Redis, SQL Server, Supabase, PlanetScale, Neon
- Generic patterns:
  - JWT tokens (eyJ...), bearer tokens, basic auth headers, URLs with embedded credentials

**Section sources**
- [sanitize-code.js:319-350](file://sanitize-code.js#L319-L350)
- [sanitize-code.js:356-378](file://sanitize-code.js#L356-L378)
- [sanitize-code.js:383-403](file://sanitize-code.js#L383-L403)
- [sanitize-code.js:467-495](file://sanitize-code.js#L467-L495)
- [sanitize-code.js:595-609](file://sanitize-code.js#L595-L609)

## Dependency Analysis
- KNOWN_PATTERNS depends on:
  - Regex engines for pattern matching
  - Context keywords for nearby-line validation
  - Environment variable naming conventions
- sanitizeContent() depends on:
  - KNOWN_PATTERNS
  - CONFIG constants for limits and thresholds
  - Replacement logic to substitute secrets with process.env.VARIABLE_NAME
- detectSecretsOnlySync() mirrors sanitizeContent() for interactive scanning.

```mermaid
graph TB
Patterns["KNOWN_PATTERNS"] --> Sanitizer["sanitizeContent()"]
Patterns --> Detector["detectSecretsOnlySync()"]
Config["CONFIG"] --> Sanitizer
Config --> Detector
Context["CONTEXT_KEYWORDS"] --> Sanitizer
Context --> Detector
```

**Diagram sources**
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)

**Section sources**
- [sanitize-code.js:190-308](file://sanitize-code.js#L190-L308)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)

## Performance Considerations
- Regex execution limits: Each pattern is executed with a cap on matches per pattern to prevent regex hangs.
- Content truncation: Large files are truncated to a safe size for pattern matching.
- Near-line context: Context checks are limited to ±5 lines around matches to reduce overhead.
- Early termination: Duplicate secrets are skipped to minimize redundant processing.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- False positives on short keywords:
  - The system enforces exact word boundary matching for keywords ≤4 characters by splitting camelCase/snake_case before comparison.
- Generic alphanumeric matches:
  - The sanitizer removed generic patterns that could match code identifiers; only distinctive formats remain in Phase 1.
- Context gating failures:
  - Ensure the code contains nearby context keywords for patterns that require them (e.g., aws, azure, secret, access).
- Aggressive mode:
  - Entropy-based detection is disabled by default; enable aggressive mode to include low-confidence matches.

**Section sources**
- [sanitize-code.js:1088-1105](file://sanitize-code.js#L1088-L1105)
- [sanitize-code.js:2204-2224](file://sanitize-code.js#L2204-L2224)
- [README.md:626-631](file://README.md#L626-L631)

## Conclusion
The known pattern detection phase leverages 150+ service-specific regex patterns designed to match distinctive formats rather than generic alphanumeric strings. By combining word boundary enforcement, context gating, and careful severity classification, the sanitizer achieves high confidence matches with minimal false positives. The Phase 1 results are complemented by subsequent phases to provide a robust, multi-layered approach to secret detection and sanitization.