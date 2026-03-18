# Configuration and Customization

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [sanitize-code.js](file://sanitize-code.js)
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
10. [Appendices](#appendices)

## Introduction
This document explains how to configure and customize the Universal Code Sanitizer. It focuses on:
- The CONFIG object for directory/file filtering, processing extensions, filename patterns, and safety thresholds
- Customizing KNOWN_PATTERNS to add new detection patterns, including syntax, severity levels, and environment variable mapping
- Extending CONTEXT_KEYWORDS for context-aware detection
- Practical steps to add service-specific patterns responsibly
- Adjusting safety thresholds and their impact on detection sensitivity
- Guidelines for maintaining backward compatibility
- Performance considerations and optimization strategies
- Troubleshooting pattern conflicts and tuning false positives

## Project Structure
The project consists of a single executable script that defines configuration, detection logic, and CLI behavior. Key areas:
- Configuration constants (CONFIG, KNOWN_PATTERNS, CONTEXT_KEYWORDS, SENSITIVE_FILE_PATTERNS)
- File discovery and filtering logic
- Multi-phase detection engine
- Interactive CLI and reporting

```mermaid
graph TB
A["sanitize-code.js"] --> B["CONFIG"]
A --> C["KNOWN_PATTERNS"]
A --> D["CONTEXT_KEYWORDS"]
A --> E["SENSITIVE_FILE_PATTERNS"]
A --> F["File Discovery"]
A --> G["Detection Engine"]
A --> H["CLI & Reporting"]
```

**Diagram sources**
- [sanitize-code.js:186-308](file://sanitize-code.js#L186-L308)
- [sanitize-code.js:314-610](file://sanitize-code.js#L314-L610)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:680-795](file://sanitize-code.js#L680-L795)
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1027-1190](file://sanitize-code.js#L1027-L1190)
- [sanitize-code.js:1466-2115](file://sanitize-code.js#L1466-L2115)

**Section sources**
- [sanitize-code.js:1-100](file://sanitize-code.js#L1-L100)
- [package.json:1-51](file://package.json#L1-L51)

## Core Components
This section documents the primary configuration surfaces and their roles.

- CONFIG: Centralized filtering and safety thresholds controlling which files are processed and how aggressively detection runs.
- KNOWN_PATTERNS: High-confidence, service-specific regex patterns with severity and environment variable mapping.
- CONTEXT_KEYWORDS: Words and phrases used to infer secret-bearing variable names during context-aware detection.
- SENSITIVE_FILE_PATTERNS: Regex patterns identifying files that should be flagged for manual review rather than processed.

Key responsibilities:
- CONFIG drives file discovery and safety limits (timeouts, sizes, line counts).
- KNOWN_PATTERNS provides definitive matches with strong confidence.
- CONTEXT_KEYWORDS improves recall by catching secret-like assignments.
- SENSITIVE_FILE_PATTERNS protects privacy-sensitive files from accidental modification.

**Section sources**
- [sanitize-code.js:186-308](file://sanitize-code.js#L186-L308)
- [sanitize-code.js:314-610](file://sanitize-code.js#L314-L610)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:680-795](file://sanitize-code.js#L680-L795)

## Architecture Overview
The sanitizer’s configuration influences the entire pipeline: file discovery, filtering, detection phases, and output.

```mermaid
graph TB
subgraph "Configuration"
CFG["CONFIG"]
KP["KNOWN_PATTERNS"]
CK["CONTEXT_KEYWORDS"]
SFP["SENSITIVE_FILE_PATTERNS"]
end
subgraph "Discovery"
DF["shouldProcessFile()"]
SF["isSensitiveFile()"]
end
subgraph "Detection"
KP1["Phase 1: Known Patterns"]
KP2["Phase 2: Context-Aware"]
KP3["Phase 3: Entropy (Aggressive)"]
end
subgraph "Output"
REP["Reporting & CLI"]
end
CFG --> DF
CFG --> SF
KP --> KP1
CK --> KP2
SFP --> SF
DF --> KP1
DF --> KP2
DF --> KP3
KP1 --> REP
KP2 --> REP
KP3 --> REP
```

**Diagram sources**
- [sanitize-code.js:936-959](file://sanitize-code.js#L936-L959)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:1040-1069](file://sanitize-code.js#L1040-L1069)
- [sanitize-code.js:1074-1128](file://sanitize-code.js#L1074-L1128)
- [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)
- [sanitize-code.js:1466-2115](file://sanitize-code.js#L1466-L2115)

## Detailed Component Analysis

### CONFIG: Directory Filtering, Processing Rules, and Safety Thresholds
The CONFIG object controls:
- skipDirs: Namespaces and build artifacts to skip universally
- skipFiles: Lock files and OS metadata to skip
- processExtensions: Text-based file types to process
- processFilenames: Named files (e.g., Dockerfile) to process regardless of extension
- skipExtensions: Binary and large files to skip
- maxFileSize: Per-file size limit
- fileTimeoutMs: Per-file timeout for processing
- minEntropy: Minimum entropy for high-entropy detection
- minSecretLength and maxSecretLength: Bounds for candidate secret lengths
- maxLines: Upper bound on lines per file

Customization tips:
- Add new extensions to processExtensions to include additional languages or config files.
- Add filenames to processFilenames for infrastructure-as-code files (e.g., serverless.yml).
- Extend skipExtensions to avoid scanning large/minified/binary artifacts.
- Adjust fileTimeoutMs to balance speed vs. completeness.
- Tune minEntropy and length bounds to reduce false positives or increase sensitivity.

Impact on detection:
- Larger timeouts and higher maxLines improve coverage but risk performance.
- Lower minEntropy increases sensitivity but may raise false positives.
- Extensive skip lists reduce noise but may miss edge cases.

**Section sources**
- [sanitize-code.js:190-308](file://sanitize-code.js#L190-L308)
- [sanitize-code.js:936-959](file://sanitize-code.js#L936-L959)
- [sanitize-code.js:999-1003](file://sanitize-code.js#L999-L1003)
- [sanitize-code.js:1473-1490](file://sanitize-code.js#L1473-L1490)
- [sanitize-code.js:820-840](file://sanitize-code.js#L820-L840)

### KNOWN_PATTERNS: Adding New Detection Patterns
Purpose:
- Define high-confidence, service-specific regex patterns.
- Assign severity levels and environment variable names for replacement.

Pattern structure:
- name: Human-readable label for the pattern
- pattern: Global regex with word boundaries where appropriate
- severity: CRITICAL, HIGH, MEDIUM, LOW
- env: Environment variable name to use in replacements
- context: Optional array of keywords to require nearby context (limits false positives)

Guidelines:
- Prefer distinctive formats (prefixes, suffixes, special characters) over generic alphanumeric sequences.
- Use word boundaries to avoid matching code identifiers.
- Include context when the pattern alone is too generic.
- Keep patterns minimal and precise; avoid matching unrelated strings.

Severity mapping:
- CRITICAL: Production credentials, private keys, secrets exposed in logs
- HIGH: API keys, tokens, access credentials
- MEDIUM: Service-specific credentials, publishable keys
- LOW: Public keys or weak credentials

Environment variable mapping:
- env specifies the environment variable name used in process.env references.
- getEnvName normalizes variable names to uppercase and underscores.

Backward compatibility:
- Do not remove or rename existing patterns.
- Keep severity levels consistent with documented taxonomy.
- Avoid changing pattern semantics that could break existing detections.

Practical example:
- To add a new service, define a new object with a distinctive pattern, appropriate severity, and env name.
- Place it near the relevant category for maintainability.

**Section sources**
- [sanitize-code.js:314-610](file://sanitize-code.js#L314-L610)
- [sanitize-code.js:1040-1069](file://sanitize-code.js#L1040-L1069)
- [sanitize-code.js:1057-1058](file://sanitize-code.js#L1057-L1058)
- [sanitize-code.js:899-905](file://sanitize-code.js#L899-L905)
- [README.md:288-306](file://README.md#L288-L306)

### CONTEXT_KEYWORDS: Extending Context-Aware Detection
Purpose:
- Improve recall by detecting secret-like variable assignments (e.g., password, api_key, secret).
- Reduce false positives by requiring word boundary matching for short keywords.

Customization:
- Add terms that commonly indicate secrets in your codebase.
- Separate camelCase/snake_case variants with underscores for broader matching.
- Keep terms concise and relevant to avoid noise.

Short keyword handling:
- For ≤4 character keywords, exact word boundary matching is enforced to avoid matching substrings inside identifiers.

**Section sources**
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:1089-1105](file://sanitize-code.js#L1089-L1105)
- [sanitize-code.js:2206-2224](file://sanitize-code.js#L2206-L2224)

### SENSITIVE_FILE_PATTERNS: Protecting Privacy-Sensitive Files
Purpose:
- Identify files that often contain secrets and should be flagged for manual review rather than processed.

Customization:
- Add patterns for platform-specific credential files, mobile provisioning profiles, CI/CD secrets, and cloud provider configs.
- Use anchored or unanchored regex to match filenames and paths.

Behavior:
- isSensitiveFile checks both basename and relative path against patterns.
- Sensitive files are excluded from content scanning and reported separately.

**Section sources**
- [sanitize-code.js:680-795](file://sanitize-code.js#L680-L795)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)

### Pattern Addition Workflow
Step-by-step process:
1. Identify a service-specific secret format with distinctive characteristics.
2. Design a precise regex with word boundaries and anchors where applicable.
3. Optionally add context keywords to require nearby mentions.
4. Choose an appropriate severity level aligned with documented taxonomy.
5. Select a descriptive env variable name; normalize via getEnvName.
6. Insert the pattern into KNOWN_PATTERNS near the relevant category.
7. Test with representative code samples to validate precision and recall.
8. Verify that the change does not conflict with existing patterns.

Conflict prevention:
- Avoid overlapping patterns that target the same secret format.
- Prefer distinctive prefixes/suffixes over generic sequences.
- Use context arrays to constrain matches to relevant contexts.

**Section sources**
- [sanitize-code.js:314-610](file://sanitize-code.js#L314-L610)
- [sanitize-code.js:899-905](file://sanitize-code.js#L899-L905)
- [README.md:409-422](file://README.md#L409-L422)

## Dependency Analysis
Relationships among configuration components and detection phases:

```mermaid
graph LR
CFG["CONFIG"] --> DISC["File Discovery"]
CFG --> ENT["Entropy Thresholds"]
KP["KNOWN_PATTERNS"] --> DET1["Phase 1: Known Patterns"]
CK["CONTEXT_KEYWORDS"] --> DET2["Phase 2: Context-Aware"]
SFP["SENSITIVE_FILE_PATTERNS"] --> DISC
DISC --> DET1
DISC --> DET2
DISC --> DET3["Phase 3: Entropy"]
DET1 --> OUT["Reporting & CLI"]
DET2 --> OUT
DET3 --> OUT
```

**Diagram sources**
- [sanitize-code.js:186-308](file://sanitize-code.js#L186-L308)
- [sanitize-code.js:314-610](file://sanitize-code.js#L314-L610)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:680-795](file://sanitize-code.js#L680-L795)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)

**Section sources**
- [sanitize-code.js:936-959](file://sanitize-code.js#L936-L959)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)

## Performance Considerations
- File filtering reduces workload:
  - skipExtensions avoids heavy binary files
  - processExtensions narrows to text-based files
  - maxFileSize and maxLines protect against large inputs
- Timeout control:
  - fileTimeoutMs prevents long-running files from stalling the scan
  - withTimeout wraps expensive operations
- Pattern efficiency:
  - Prefer anchored, bounded regex to minimize backtracking
  - Limit match counts per pattern to avoid regex blowups
- Context-aware constraints:
  - Nearby-line context (±5) reduces false positives without scanning entire files
- Entropy detection:
  - Aggressive mode is optional; enable only when needed to reduce false positives

Optimization strategies:
- Keep KNOWN_PATTERNS concise and distinctive
- Use context arrays to reduce unnecessary scanning
- Increase timeouts only for very large projects
- Avoid adding overly broad patterns that trigger frequently

**Section sources**
- [sanitize-code.js:158-184](file://sanitize-code.js#L158-L184)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)
- [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)
- [sanitize-code.js:2147-2162](file://sanitize-code.js#L2147-L2162)

## Troubleshooting Guide
Common issues and resolutions:

- False positives from generic patterns
  - Symptom: Non-secret strings flagged (e.g., identifiers, URLs)
  - Resolution: Use distinctive prefixes/suffixes; add context arrays; shorten or remove generic patterns
  - Reference: v3.3 note about removing generic alphanumeric patterns

- Short keyword false positives
  - Symptom: “iv”, “pass” matching inside words
  - Resolution: Short keywords use exact word boundary matching; ensure camelCase/snake_case normalization is considered

- Overly aggressive entropy detection
  - Symptom: High-entropy strings flagged without context
  - Resolution: Disable aggressive mode or tune minEntropy; add context checks

- Missed secrets
  - Symptom: Service-specific secrets not detected
  - Resolution: Add a distinctive pattern with appropriate severity and env mapping; place near the relevant category

- Performance bottlenecks
  - Symptom: Slow scans or timeouts
  - Resolution: Increase fileTimeoutMs cautiously; refine skipExtensions/processExtensions; avoid overly broad patterns

- Sensitive files not processed
  - Symptom: Files flagged but not scanned
  - Resolution: Confirm SENSITIVE_FILE_PATTERNS matches; these files are intentionally skipped

**Section sources**
- [README.md:42-50](file://README.md#L42-L50)
- [sanitize-code.js:1089-1105](file://sanitize-code.js#L1089-L1105)
- [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)
- [sanitize-code.js:2147-2162](file://sanitize-code.js#L2147-L2162)
- [sanitize-code.js:999-1003](file://sanitize-code.js#L999-L1003)
- [sanitize-code.js:680-795](file://sanitize-code.js#L680-L795)

## Conclusion
The Universal Code Sanitizer’s configuration enables precise, scalable, and safe secret detection. By leveraging CONFIG for filtering and safety, KNOWN_PATTERNS for high-confidence matches, CONTEXT_KEYWORDS for context-aware recall, and SENSITIVE_FILE_PATTERNS for privacy protection, teams can tailor detection to their environments while maintaining backward compatibility and performance. Use the provided guidelines to add new patterns responsibly, adjust thresholds thoughtfully, and troubleshoot confidently.

## Appendices

### Appendix A: Severity and Confidence Reference
- Severity levels:
  - CRITICAL: Production credentials, private keys
  - HIGH: API keys, tokens, access credentials
  - MEDIUM: Service-specific credentials, publishable keys
  - LOW: Public keys or weak credentials
- Confidence levels:
  - HIGH: Known regex patterns
  - MEDIUM: Context-aware detection
  - LOW: Entropy analysis (aggressive mode)

**Section sources**
- [README.md:288-306](file://README.md#L288-L306)