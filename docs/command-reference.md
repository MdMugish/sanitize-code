# Command Reference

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
This document provides a comprehensive command reference for the Universal Code Sanitizer CLI. It explains the complete syntax, including positional arguments and optional flags, and details the purpose, defaults, and interaction effects of each option. It also clarifies the differences between interactive and auto modes, describes advanced options like timeout configuration and verbose logging, and provides practical examples and integration guidance for CI/CD and automated workflows.

## Project Structure
The CLI is implemented as a single executable script with a companion README and package metadata. The primary runtime logic resides in the main script, which parses command-line arguments, orchestrates scanning and replacement, and generates reports.

```mermaid
graph TB
A["sanitize-code.js<br/>Main CLI and engine"] --> B["README.md<br/>Usage and examples"]
A --> C["package.json<br/>Binaries and metadata"]
```

**Diagram sources**
- [sanitize-code.js](file://sanitize-code.js)
- [README.md](file://README.md)
- [package.json](file://package.json)

**Section sources**
- [package.json:6-9](file://package.json#L6-L9)
- [README.md:243-284](file://README.md#L243-L284)

## Core Components
- CLI entrypoint and argument parsing
- Interactive and auto modes
- Aggressive mode (entropy detection)
- Dry run mode
- Verbose logging and timeout configuration
- File discovery and filtering
- Secret detection pipeline (patterns, context, entropy)
- In-place replacement and reporting

**Section sources**
- [sanitize-code.js:1470-1487](file://sanitize-code.js#L1470-L1487)
- [sanitize-code.js:1470-1587](file://sanitize-code.js#L1470-L1587)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:1999-2115](file://sanitize-code.js#L1999-L2115)

## Architecture Overview
The CLI follows a straightforward flow: parse options, discover files, scan for secrets, present findings, and either apply replacements (interactive or auto) or exit (dry run). Logging and timeouts are integrated throughout.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "sanitize-code.js"
participant FS as "File System"
participant Engine as "Detection Engine"
participant Reporter as "Reporter"
User->>CLI : "node sanitize-code.js <project-path> [options]"
CLI->>CLI : "Parse options and validate project path"
CLI->>FS : "Discover files (skip lists, sizes)"
FS-->>CLI : "List of files"
loop For each file
CLI->>Engine : "Detect secrets (patterns/context/entropy)"
Engine-->>CLI : "Findings per file"
end
alt Interactive mode
CLI->>User : "Show findings table and commands"
User->>CLI : "Select replacements"
else Auto mode
CLI->>User : "Replace all without prompt"
else Dry run
CLI->>User : "Show what would be replaced"
end
CLI->>FS : "Write replacements to original files"
CLI->>Reporter : "Generate JSON report"
Reporter-->>CLI : "Report path"
CLI-->>User : "Summary and next steps"
```

**Diagram sources**
- [sanitize-code.js:1470-1587](file://sanitize-code.js#L1470-L1587)
- [sanitize-code.js:1620-1851](file://sanitize-code.js#L1620-L1851)
- [sanitize-code.js:1999-2115](file://sanitize-code.js#L1999-L2115)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

## Detailed Component Analysis

### Command Syntax and Options
- Syntax: node sanitize-code.js <project-path> [options]
- Positional argument:
  - project-path: Path to the project directory (required)
- Optional flags:
  - --interactive: Interactive mode (review before replacing; DEFAULT)
  - --auto: Auto mode (replace all without asking)
  - --aggressive: Enable aggressive mode (entropy detection; may increase false positives)
  - --dry-run: Show what would be replaced without making changes
  - --include-all: Process ALL text files (slower but thorough)
  - --verbose, -v: Show detailed logs of each file being processed
  - --timeout=N: Set timeout per file in seconds (default: 5)
  - --help, -h: Show help message

Defaults and interactions:
- Interactive mode is the default unless --auto is specified.
- --dry-run suppresses in-place modifications and exits after showing findings.
- --aggressive enables entropy-based detection, increasing sensitivity but also false positives.
- --include-all bypasses default file-type filtering to scan more files.
- --verbose increases log verbosity; --timeout controls per-file processing limits.

Practical examples:
- node sanitize-code.js ./my-project
- node sanitize-code.js ./my-project --auto
- node sanitize-code.js ./my-project --dry-run
- node sanitize-code.js ./my-project --aggressive
- node sanitize-code.js ./my-project --verbose
- node sanitize-code.js ./my-project --timeout=10

**Section sources**
- [README.md:243-284](file://README.md#L243-L284)
- [sanitize-code.js:1470-1517](file://sanitize-code.js#L1470-L1517)
- [sanitize-code.js:1520-1527](file://sanitize-code.js#L1520-L1527)

### Interactive vs Auto Modes
- Interactive mode:
  - Presents a compact findings table with severity and confidence indicators.
  - Provides commands to replace all, replace specific items (supports ranges), ignore specific items, preview a finding, list the table, or quit.
  - Requires explicit confirmation before modifying original files.
- Auto mode:
  - Replaces all detected secrets without prompting.
  - Suitable for scripted environments where human review is not desired.

When to use each:
- Use interactive mode for manual review, especially in sensitive repositories or when reviewing unknown codebases.
- Use auto mode for automated pipelines where speed and consistency are prioritized and where findings are pre-reviewed.

**Section sources**
- [README.md:208-240](file://README.md#L208-L240)
- [sanitize-code.js:1840-1982](file://sanitize-code.js#L1840-L1982)

### Advanced Options
- Aggressive mode (--aggressive):
  - Enables entropy-based detection of high-entropy strings that are likely secrets.
  - Increases sensitivity but may raise false positives; use cautiously.
- Verbose logging (--verbose, -v):
  - Emits detailed logs for each file processed, useful for diagnosing slow or problematic files.
- Timeout configuration (--timeout=N):
  - Sets per-file timeout in seconds (default: 5).
  - Long-running files are skipped to prevent hangs; adjust for large or complex projects.

**Section sources**
- [README.md:188-198](file://README.md#L188-L198)
- [sanitize-code.js:1473-1490](file://sanitize-code.js#L1473-L1490)
- [sanitize-code.js:1470-1517](file://sanitize-code.js#L1470-L1517)

### Relationship Between CLI Options and Internal Processing
- Mode selection:
  - --auto disables interactive prompts and replaces all findings.
  - --dry-run short-circuits replacement and prints a summary.
- Detection pipeline:
  - Known patterns, context-aware detection, and entropy detection (when --aggressive is enabled).
- File filtering:
  - Default filters skip binary and large files; --include-all relaxes these filters.
- Logging and timeouts:
  - --verbose increases log level; --timeout adjusts per-file processing limits.

**Section sources**
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:1477-1490](file://sanitize-code.js#L1477-L1490)
- [sanitize-code.js:1668-1721](file://sanitize-code.js#L1668-L1721)

### Practical Examples and Effects
- node sanitize-code.js ./my-project
  - Runs interactive mode with default timeout and logging.
- node sanitize-code.js ./my-project --auto
  - Replaces all findings without prompts.
- node sanitize-code.js ./my-project --dry-run
  - Shows findings and planned replacements without modifying files.
- node sanitize-code.js ./my-project --aggressive
  - Adds entropy-based detections to the findings.
- node sanitize-code.js ./my-project --verbose
  - Logs detailed progress and file-level activities.
- node sanitize-code.js ./my-project --timeout=10
  - Extends per-file timeout to 10 seconds.

**Section sources**
- [README.md:243-265](file://README.md#L243-L265)
- [sanitize-code.js:1470-1527](file://sanitize-code.js#L1470-L1527)

### Integration with CI/CD and Automated Workflows
- Recommended approach:
  - Use --dry-run in pull requests to surface potential findings without modifying code.
  - Use --auto in release pipelines after manual review and approval.
  - Increase --timeout for large monorepos or projects with heavy assets.
  - Combine --verbose for debugging and artifact collection.
- Safety:
  - Always commit code before running the sanitizer.
  - Review sensitive files flagged by the tool (they are not processed).
  - Verify application behavior post-sanitization.

**Section sources**
- [README.md:382-401](file://README.md#L382-L401)
- [README.md:243-265](file://README.md#L243-L265)

## Dependency Analysis
The CLI depends on Node.js built-ins and its own detection engine. There are no external runtime dependencies declared in the package metadata.

```mermaid
graph TB
CLI["sanitize-code.js"] --> FS["fs"]
CLI --> PATH["path"]
CLI --> READLINE["readline"]
CLI --> CRYPTO["crypto"]
CLI --> DETECT["Detection Engine<br/>Patterns/Context/Entropy"]
CLI --> REPORT["Reports<br/>JSON/Text"]
```

**Diagram sources**
- [sanitize-code.js:72-76](file://sanitize-code.js#L72-L76)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

**Section sources**
- [package.json:1-50](file://package.json#L1-L50)

## Performance Considerations
- Timeout tuning:
  - Increase --timeout for large files or complex projects to avoid premature skips.
- Verbosity:
  - --verbose adds overhead; disable for faster runs unless debugging is needed.
- Aggressive mode:
  - Entropy detection adds computational cost; enable only when necessary.
- File filtering:
  - Default filters improve performance by skipping binary and large files; use --include-all only when required.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common command-line errors and resolutions:
- Project path does not exist:
  - Ensure the path points to a valid directory.
- Project path is not a directory:
  - Provide a directory path, not a file.
- Permission denied when writing:
  - Ensure write permissions to the target directory; run from a writable location.
- Unexpected errors during processing:
  - Use --verbose to capture detailed logs; inspect the generated log file for specifics.

Timeout and performance:
- If files are skipped due to timeouts, increase --timeout or reduce project scope.
- Large files or excessive binary content may be skipped by default; use --include-all with caution.

Sensitive files:
- Files matching sensitive patterns are flagged and not processed; review them manually.

**Section sources**
- [sanitize-code.js:1592-1601](file://sanitize-code.js#L1592-L1601)
- [sanitize-code.js:1685-1698](file://sanitize-code.js#L1685-L1698)
- [sanitize-code.js:1700-1721](file://sanitize-code.js#L1700-L1721)
- [sanitize-code.js:1797-1809](file://sanitize-code.js#L1797-L1809)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)

## Conclusion
The Universal Code Sanitizer CLI offers flexible modes and options to suit diverse workflows. Interactive mode ensures safety and control, auto mode streamlines automation, and advanced options like aggressive mode, verbose logging, and timeout configuration tailor performance and coverage. Integrate --dry-run in CI for early detection, and use --auto in controlled release contexts after manual review.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Option Reference Summary
- --interactive: Interactive mode (default)
- --auto: Auto mode (replace all)
- --aggressive: Enable entropy detection
- --dry-run: Show planned changes without modifying
- --include-all: Process all text files
- --verbose, -v: Detailed logging
- --timeout=N: Per-file timeout in seconds (default: 5)
- --help, -h: Show help

**Section sources**
- [README.md:267-284](file://README.md#L267-L284)
- [sanitize-code.js:1470-1517](file://sanitize-code.js#L1470-L1517)