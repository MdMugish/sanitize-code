# Detection Methods

<cite>
**Referenced Files in This Document**
- [sanitize-code.js](file://sanitize-code.js)
- [README.md](file://README.md)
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
This document explains the four-phase detection engine used by the Universal Code Sanitizer. It focuses on:
- Phase 1: Known Patterns with 150+ service-specific regex patterns
- Phase 2: Context-Aware Analysis using variable name keywords
- Phase 3: Entropy Analysis for high-randomness strings
- Phase 4: Sensitive File Detection

It documents implementation details, confidence scoring, thresholds, and how findings are combined and prioritized. It also covers false positive reduction techniques, severity classification, and tuning guidance.

## Project Structure
The detection engine is implemented in a single script with clearly separated phases and supporting utilities.

```mermaid
graph TB
A["sanitize-code.js"] --> B["Phase 1: Known Patterns"]
A --> C["Phase 2: Context-Aware Analysis"]
A --> D["Phase 3: Entropy Analysis"]
A --> E["Phase 4: Sensitive File Detection"]
A --> F["Utilities & Helpers"]
A --> G["CLI & Reporting"]
```

**Diagram sources**
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)

**Section sources**
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)

## Core Components
- Known Patterns: A curated list of 150+ regex patterns targeting distinct service formats (prefixes, suffixes, special characters, formats).
- Context-Aware Analysis: Detects secrets by analyzing variable names in assignments and applying word-boundary normalization for short keywords.
- Entropy Analysis: Flags high-entropy strings under aggressive mode, with additional context validation.
- Sensitive File Detection: Identifies files commonly containing secrets (e.g., environment files, key files, cloud/service configs).

**Section sources**
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:797-840](file://sanitize-code.js#L797-L840)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)

## Architecture Overview
The detection engine runs in two modes:
- Interactive scanning: Scans files, collects findings, displays a compact table, and applies replacements upon user confirmation.
- Synchronous detection-only: Used internally to collect findings without replacements.

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant FS as "File System"
participant Detector as "Detection Engine"
participant Reporter as "Reporting"
CLI->>FS : Enumerate files
FS-->>CLI : File list
CLI->>Detector : Scan content (per file)
Detector->>Detector : Phase 1 Known Patterns
Detector->>Detector : Phase 2 Context-Aware
Detector->>Detector : Phase 3 Entropy (aggressive?)
Detector-->>CLI : Findings (masked, severity, confidence)
CLI->>Reporter : Generate JSON/text report
Reporter-->>CLI : Reports
```

**Diagram sources**
- [sanitize-code.js:1637-1777](file://sanitize-code.js#L1637-L1777)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

## Detailed Component Analysis

### Phase 1: Known Patterns (High Confidence)
- Purpose: Detect secrets using distinctive, hard-to-miss patterns (prefixes, suffixes, special characters, formats).
- Implementation:
  - Iterates over a curated list of patterns with associated metadata (name, severity, environment variable name).
  - Applies each pattern against the content and records matches with confidence HIGH.
  - Some patterns require nearby context (e.g., “aws”, “secret”) and are validated against ±5 lines around the match.
  - Uses word boundaries to avoid matching code identifiers (e.g., short keywords require exact word boundaries).
- Confidence and Severity:
  - Confidence: HIGH
  - Severity: CRITICAL, HIGH, MEDIUM, LOW depending on the pattern category.
- Thresholds:
  - Uses predefined regex patterns; no numeric threshold here.
- False Positive Reduction:
  - Context gating for patterns requiring context.
  - Word boundary enforcement for short keywords.
  - Distinctive formats (prefixes/suffixes/special characters) minimize accidental matches.

Concrete examples from the codebase:
- AWS Access Key ID: [sanitize-code.js:320](file://sanitize-code.js#L320)
- Stripe Secret Key: [sanitize-code.js:357-361](file://sanitize-code.js#L357-L361)
- GitHub Personal Access Token: [sanitize-code.js:384](file://sanitize-code.js#L384)
- OpenAI API Key: [sanitize-code.js:445-446](file://sanitize-code.js#L445-L446)
- JWT Token: [sanitize-code.js:596](file://sanitize-code.js#L596)
- URL with Credentials: [sanitize-code.js:608](file://sanitize-code.js#L608)

**Section sources**
- [sanitize-code.js:1040-1069](file://sanitize-code.js#L1040-L1069)
- [sanitize-code.js:2136-2185](file://sanitize-code.js#L2136-L2185)
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)

### Phase 2: Context-Aware Analysis (Medium Confidence)
- Purpose: Detect secrets by analyzing variable names in assignments (e.g., key = "value").
- Implementation:
  - Scans for assignments with quoted values and checks if the variable name contains secret-related keywords.
  - For short keywords (≤4 chars), enforces exact word boundaries by splitting camelCase/snake_case and checking membership.
  - Applies filters to avoid false positives (e.g., environment placeholders, booleans, single-word values).
  - Records findings with confidence MEDIUM and severity HIGH.
- Confidence and Severity:
  - Confidence: MEDIUM
  - Severity: HIGH
- Thresholds:
  - Value length threshold: minimum 8 characters.
  - Additional heuristics filter out likely non-secrets.
- False Positive Reduction:
  - Exact word boundary matching for short keywords.
  - Exclusion of common placeholder patterns and non-secret-like values.
  - Normalization of camelCase/acronyms before matching.

Concrete examples from the codebase:
- Assignment pattern and variable name keyword matching: [sanitize-code.js:1076-1128](file://sanitize-code.js#L1076-L1128)
- Context keyword list: [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)

**Section sources**
- [sanitize-code.js:1076-1128](file://sanitize-code.js#L1076-L1128)
- [sanitize-code.js:2189-2249](file://sanitize-code.js#L2189-L2249)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)

### Phase 3: Entropy Analysis (Low Confidence)
- Purpose: Detect high-entropy strings that are likely secrets.
- Implementation:
  - Enabled only in aggressive mode.
  - Scans for quoted strings of moderate length and computes Shannon entropy.
  - Applies additional filters to avoid false positives (e.g., localhost URLs, natural language, paths, data URIs).
  - Validates context near the match to increase confidence.
  - Records findings with confidence LOW and severity MEDIUM.
- Confidence and Severity:
  - Confidence: LOW
  - Severity: MEDIUM
- Thresholds:
  - Minimum length: 8 characters (global config).
  - Maximum length: 500 characters (global config).
  - Entropy threshold: tuned per mode (higher threshold in aggressive mode).
- False Positive Reduction:
  - Length limits and repeated character checks.
  - Filters for pure numbers, pure letters, snake/kebab/CONSTANT casing.
  - Context keyword validation near the match.

Concrete examples from the codebase:
- Entropy calculation: [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)
- High-entropy detection loop: [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)
- Context validation for entropy: [sanitize-code.js:846-860](file://sanitize-code.js#L846-L860)

**Section sources**
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)
- [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)
- [sanitize-code.js:2255-2298](file://sanitize-code.js#L2255-L2298)

### Phase 4: Sensitive File Detection
- Purpose: Identify files that commonly contain secrets and mark them for manual review.
- Implementation:
  - Maintains a list of patterns for filenames and relative paths.
  - Flags files during discovery; content is not scanned; they are listed separately.
- Scope:
  - Environment files (.env*, local variants), key/certificate files (*.pem, *.key, *.p12, *.pfx, *.jks, *.cer, *.crt), credentials files, cloud/service config files, mobile/iOS/Android configs, backend configs, and more.
- Action:
  - Not processed; flagged for manual review.

Concrete examples from the codebase:
- Sensitive file patterns: [sanitize-code.js:680-795](file://sanitize-code.js#L680-L795)
- Sensitive file detection during discovery: [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)

**Section sources**
- [sanitize-code.js:680-795](file://sanitize-code.js#L680-L795)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)

### Combined Findings and Prioritization
- Findings are collected across phases with:
  - Type: Pattern name or contextual type
  - Severity: CRITICAL/HIGH/MEDIUM/LOW
  - Confidence: HIGH/MEDIUM/LOW
  - Environment variable target: derived from pattern or inferred from variable name
- Prioritization:
  - Severity drives urgency (CRITICAL > HIGH > MEDIUM > LOW).
  - Confidence indicates trust level (HIGH > MEDIUM > LOW).
- Interactive CLI:
  - Presents a compact table with severity and confidence indicators.
  - Allows selective replacement or preview of context.

**Section sources**
- [sanitize-code.js:1060-1068](file://sanitize-code.js#L1060-L1068)
- [sanitize-code.js:1119-1127](file://sanitize-code.js#L1119-L1127)
- [sanitize-code.js:1162-1170](file://sanitize-code.js#L1162-L1170)
- [sanitize-code.js:1401-1424](file://sanitize-code.js#L1401-L1424)

## Dependency Analysis
The detection engine depends on:
- Configuration constants for thresholds and timeouts.
- Pattern lists for known secrets and sensitive files.
- Utility functions for entropy calculation, masking, environment variable naming, and file filtering.

```mermaid
graph LR
CFG["CONFIG (thresholds)"] --> P1["Phase 1"]
CFG --> P2["Phase 2"]
CFG --> P3["Phase 3"]
PAT["KNOWN_PATTERNS"] --> P1
CTX["CONTEXT_KEYWORDS"] --> P2
ENT["calculateEntropy()"] --> P3
SFP["SENSITIVE_FILE_PATTERNS"] --> SF["Sensitive Files"]
P1 --> OUT["Findings"]
P2 --> OUT
P3 --> OUT
SF --> OUT
```

**Diagram sources**
- [sanitize-code.js:190-308](file://sanitize-code.js#L190-L308)
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:797-840](file://sanitize-code.js#L797-L840)
- [sanitize-code.js:680-795](file://sanitize-code.js#L680-L795)

**Section sources**
- [sanitize-code.js:190-308](file://sanitize-code.js#L190-L308)
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:797-840](file://sanitize-code.js#L797-L840)
- [sanitize-code.js:680-795](file://sanitize-code.js#L680-L795)

## Performance Considerations
- Regex safety:
  - Limits per-pattern match counts and content truncation to prevent regex hangs.
  - Uses lastIndex resets and bounded match caps.
- Early exits:
  - Skips binary files, oversized files, and files exceeding line limits.
- Aggressive mode:
  - Entropy detection is opt-in to reduce false positives and processing overhead.
- Timeout protection:
  - Per-file timeout and overall logging support.

**Section sources**
- [sanitize-code.js:2126-2130](file://sanitize-code.js#L2126-L2130)
- [sanitize-code.js:2141](file://sanitize-code.js#L2141)
- [sanitize-code.js:996-1003](file://sanitize-code.js#L996-L1003)
- [sanitize-code.js:1474-1490](file://sanitize-code.js#L1474-L1490)

## Troubleshooting Guide
- Tuning sensitivity:
  - Use aggressive mode to enable entropy detection; note higher false-positive risk.
  - Adjust global thresholds (min/max lengths, entropy) if needed.
- Reducing false positives:
  - Short keywords (≤4 chars) are enforced with exact word boundaries; ensure variable names are properly camelCase/snake_case.
  - Avoid generic alphanumeric patterns; rely on distinctive formats.
  - Review context-gated patterns’ nearby context to ensure matches occur near relevant terms.
- Handling false positives:
  - Ignore specific items in interactive mode.
  - Use dry-run to preview changes before applying.
- Common issues:
  - Binary or overly large files are skipped automatically.
  - JSON files are skipped and listed for manual review to avoid false positives.
  - Files with null bytes are treated as binary and skipped.

**Section sources**
- [sanitize-code.js:1478-1487](file://sanitize-code.js#L1478-L1487)
- [sanitize-code.js:1089-1105](file://sanitize-code.js#L1089-L1105)
- [sanitize-code.js:1153-1171](file://sanitize-code.js#L1153-L1171)
- [sanitize-code.js:996-1003](file://sanitize-code.js#L996-L1003)
- [sanitize-code.js:1668-1673](file://sanitize-code.js#L1668-L1673)

## Conclusion
The four-phase detection engine balances precision and recall:
- Known patterns provide very high confidence detections for distinctive formats.
- Context-aware analysis reduces false positives by validating variable names and nearby context.
- Entropy analysis catches hidden secrets under aggressive mode with additional safeguards.
- Sensitive file detection ensures risky files are flagged for manual review.

Severity and confidence levels guide prioritization, while interactive controls give users fine-grained control over replacements.