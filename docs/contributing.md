# Contributing and Development

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [package.json](file://package.json)
- [sanitize-code.js](file://sanitize-code.js)
- [.gitignore](file://.gitignore)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Development Setup](#development-setup)
8. [Contributing New Detection Patterns](#contributing-new-detection-patterns)
9. [Testing Procedures](#testing-procedures)
10. [Code Style Guidelines](#code-style-guidelines)
11. [Release Process and Version Management](#release-process-and-version-management)
12. [Community Contribution Opportunities](#community-contribution-opportunities)
13. [Extending the Tool and Custom Modules](#extending-the-tool-and-custom-modules)
14. [Roadmap and Future Directions](#roadmap-and-future-directions)
15. [Troubleshooting Guide](#troubleshooting-guide)
16. [Conclusion](#conclusion)

## Introduction
This document provides comprehensive contributing and development guidance for the Universal Code Sanitizer project. It covers development setup, codebase structure, architectural patterns, contributing detection patterns, testing procedures, code style, release management, community contributions, and roadmap. The goal is to enable contributors to confidently add new detection capabilities, improve existing logic, and extend the tool’s reach while maintaining quality and safety.

## Project Structure
The repository is minimalistic and focused on a single-purpose Node.js script that performs intelligent secret detection and sanitization across diverse project types. The primary files are:
- sanitize-code.js: The core engine implementing scanning, detection, interactive CLI, and reporting.
- package.json: Defines metadata, scripts, engines, and distribution files.
- README.md: Documentation covering features, usage, architecture, and contribution guidelines.
- .gitignore: Ignores logs, reports, and temporary artifacts.

```mermaid
graph TB
A["sanitize-code.js"] --> B["Node.js Runtime"]
A --> C["File System APIs"]
A --> D["CLI Utilities"]
A --> E["Logging System"]
A --> F["Regex Patterns"]
A --> G["Entropy Calculator"]
A --> H["Interactive CLI"]
A --> I["Reports Generator"]
J["package.json"] --> A
K[".gitignore"] --> A
```

**Diagram sources**
- [sanitize-code.js:1-2309](file://sanitize-code.js#L1-L2309)
- [package.json:1-51](file://package.json#L1-L51)
- [.gitignore:1-25](file://.gitignore#L1-L25)

**Section sources**
- [README.md:1-459](file://README.md#L1-L459)
- [package.json:1-51](file://package.json#L1-L51)
- [sanitize-code.js:1-2309](file://sanitize-code.js#L1-L2309)
- [.gitignore:1-25](file://.gitignore#L1-L25)

## Core Components
- Logging system with configurable verbosity and file output.
- Configuration constants controlling file filtering, timeouts, and thresholds.
- Known secret patterns grouped by category with severity and environment variable mapping.
- Context-aware detection using variable naming heuristics.
- Entropy-based detection for high-entropy strings (aggressive mode).
- Interactive CLI for reviewing and selecting replacements.
- Report generation in JSON and human-readable formats.
- File discovery and processing pipeline with safety guards.

**Section sources**
- [sanitize-code.js:72-184](file://sanitize-code.js#L72-L184)
- [sanitize-code.js:189-308](file://sanitize-code.js#L189-L308)
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)
- [sanitize-code.js:1355-1464](file://sanitize-code.js#L1355-L1464)
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)

## Architecture Overview
The sanitizer follows a four-phase detection pipeline:
1. File discovery and filtering (skip directories, binary files, oversized files).
2. Secret detection using known patterns, context analysis, and entropy analysis.
3. Interactive review and selection of replacements.
4. In-place replacement and reporting.

```mermaid
graph TB
subgraph "Input Layer"
A["Project Directory"]
B["File Discovery"]
C["Filtering"]
end
subgraph "Detection Engine"
D["Known Patterns"]
E["Context Analysis"]
F["Entropy Analysis"]
end
subgraph "Analysis Layer"
G["Confidence Scoring"]
H["Severity Classification"]
end
subgraph "Interactive CLI"
I["Findings Table"]
J["User Selection"]
end
subgraph "Output Layer"
K["Apply Replacements"]
L["Generate Reports"]
end
A --> B --> C
C --> D
C --> E
C --> F
D --> G --> H
E --> G
F --> G
H --> I --> J --> K --> L
```

**Diagram sources**
- [README.md:39-117](file://README.md#L39-L117)
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)

## Detailed Component Analysis

### Logging and Configuration
- Logging levels and file output are initialized early, with timestamps and buffering for reports.
- Configuration constants define skip lists, processable extensions, timeouts, and thresholds for entropy and length.

```mermaid
flowchart TD
Start(["Init Logger"]) --> SetLevel["Set Log Level"]
SetLevel --> CreateLog["Create Log File Outside Project"]
CreateLog --> WriteHeader["Write Header to Log"]
WriteHeader --> Ready(["Ready"])
```

**Diagram sources**
- [sanitize-code.js:94-119](file://sanitize-code.js#L94-L119)
- [sanitize-code.js:121-152](file://sanitize-code.js#L121-L152)
- [sanitize-code.js:189-308](file://sanitize-code.js#L189-L308)

**Section sources**
- [sanitize-code.js:94-152](file://sanitize-code.js#L94-L152)
- [sanitize-code.js:189-308](file://sanitize-code.js#L189-L308)

### File Discovery and Filtering
- Recursively walks directories, skipping hidden and vendor directories, binary files, and oversized files.
- Flags sensitive files and JSON files for manual review.

```mermaid
flowchart TD
S(["Start Scan"]) --> ReadDir["Read Directory Entries"]
ReadDir --> IsDir{"Is Directory?"}
IsDir --> |Yes| SkipDir{"Skip?"}
SkipDir --> |Yes| NextEntry["Next Entry"]
SkipDir --> |No| Recurse["Recurse Into Subdir"]
IsDir --> |No| IsFile{"Is File?"}
IsFile --> |Yes| Filter["Filter by Extension/File"]
Filter --> SizeCheck{"Size OK?"}
SizeCheck --> |No| Skip["Skip File"]
SizeCheck --> |Yes| Add["Add to Files List"]
IsFile --> |No| NextEntry
Recurse --> ReadDir
Add --> ReadDir
Skip --> ReadDir
NextEntry --> ReadDir
```

**Diagram sources**
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:936-959](file://sanitize-code.js#L936-L959)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)
- [sanitize-code.js:930-934](file://sanitize-code.js#L930-L934)

**Section sources**
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:936-968](file://sanitize-code.js#L936-L968)

### Detection Engine
- Known patterns: 150+ service-specific regex patterns with severity and environment variable mapping.
- Context-aware detection: variable names containing secret-related keywords.
- Entropy detection: high-entropy strings in aggressive mode.
- Sensitive file detection: flags files like .env, .pem, credentials.json for manual review.

```mermaid
sequenceDiagram
participant FS as "File System"
participant Engine as "Detection Engine"
participant Patterns as "Known Patterns"
participant Context as "Context Analyzer"
participant Entropy as "Entropy Detector"
FS->>Engine : Read file content
Engine->>Patterns : Match known patterns
Patterns-->>Engine : High-confidence matches
Engine->>Context : Scan variable assignments
Context-->>Engine : Medium-confidence matches
Engine->>Entropy : Analyze high-entropy strings (aggressive)
Entropy-->>Engine : Low-confidence matches
Engine-->>FS : Return findings
```

**Diagram sources**
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)

**Section sources**
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)

### Interactive CLI and Replacement
- Presents findings in a compact table with severity and confidence.
- Supports commands to replace all, selective replace, ignore, preview, list, and quit.
- Applies replacements to original files and generates JSON and text reports.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "Interactive CLI"
participant Engine as "Detection Engine"
participant FS as "File System"
User->>CLI : Launch tool
CLI->>Engine : Scan project
Engine-->>CLI : Findings
CLI->>User : Display findings table
User->>CLI : Select actions (replace/all/ignore/preview)
CLI->>FS : Apply replacements to original files
CLI->>FS : Generate reports
CLI-->>User : Summary and next steps
```

**Diagram sources**
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)
- [sanitize-code.js:1355-1464](file://sanitize-code.js#L1355-L1464)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

**Section sources**
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)
- [sanitize-code.js:1355-1464](file://sanitize-code.js#L1355-L1464)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

## Dependency Analysis
- Built-in Node.js modules: fs, path, crypto, readline.
- No external npm dependencies declared in package.json.
- The tool relies on regex patterns and heuristics implemented internally.

```mermaid
graph LR
sanitize["sanitize-code.js"] --> fs["fs"]
sanitize --> path["path"]
sanitize --> crypto["crypto"]
sanitize --> readline["readline"]
pkg["package.json"] --> node["Node.js >= 14"]
```

**Diagram sources**
- [sanitize-code.js:72-76](file://sanitize-code.js#L72-L76)
- [package.json:34-36](file://package.json#L34-L36)

**Section sources**
- [sanitize-code.js:72-76](file://sanitize-code.js#L72-L76)
- [package.json:1-51](file://package.json#L1-L51)

## Development Setup
- Prerequisites: Node.js version 14 or newer.
- Clone the repository and navigate to the project directory.
- Install dependencies if any (currently none declared).
- Run the tool against a target project directory.

```mermaid
flowchart TD
A["Install Node.js >= 14"] --> B["Clone Repository"]
B --> C["Navigate to Project"]
C --> D["Install Dependencies (if any)"]
D --> E["Run Tool"]
E --> F["Review Output and Reports"]
```

**Section sources**
- [package.json:34-36](file://package.json#L34-L36)
- [README.md:24-33](file://README.md#L24-L33)

## Contributing New Detection Patterns
Follow these steps to add a new detection pattern:
- Edit the KNOWN_PATTERNS array in sanitize-code.js to include a new pattern object with:
  - name: Human-readable service or pattern name.
  - pattern: A regex designed to match distinctive secret formats.
  - severity: CRITICAL, HIGH, MEDIUM, or LOW.
  - env: Environment variable name to use for replacement.
  - context: Optional array of keywords to restrict matches to nearby context.
  - isFile: Optional flag to match file content patterns.
- Ensure the pattern is distinctive to avoid false positives.
- Add or update the corresponding environment variable mapping.
- Validate the pattern with representative samples and edge cases.

Guidelines:
- Prefer distinctive prefixes/suffixes and special characters over generic alphanumeric sequences.
- Include context checks for patterns that could otherwise match code identifiers.
- Keep regex efficient and bounded to prevent performance issues.

**Section sources**
- [README.md:409-422](file://README.md#L409-L422)
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)

## Testing Procedures
Recommended testing approach:
- Unit-like validation of patterns:
  - Positive cases: strings that match the pattern.
  - Negative cases: strings that should not match (common identifiers, placeholders).
  - Edge cases: boundary lengths, whitespace, punctuation.
- Integration testing:
  - Run the tool on a controlled codebase with known secrets.
  - Verify findings table severity and confidence classification.
  - Confirm interactive CLI commands produce expected replacements.
  - Validate report generation and environment variable suggestions.
- Performance testing:
  - Measure processing time for large files and deep directory trees.
  - Test timeout behavior and skip conditions.
- Safety verification:
  - Ensure sensitive files (.env, .pem) are flagged and not processed.
  - Verify binary files are skipped.
  - Confirm dry-run mode does not modify files.

**Section sources**
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)
- [sanitize-code.js:930-968](file://sanitize-code.js#L930-L968)

## Code Style Guidelines
- Use clear, descriptive variable names aligned with the detection pipeline (e.g., KNOWN_PATTERNS, CONTEXT_KEYWORDS).
- Keep regex patterns efficient and readable; add comments for distinctive formats.
- Encapsulate logic into focused functions with single responsibilities.
- Maintain consistent logging levels and messages for traceability.
- Avoid external dependencies; leverage built-in Node.js modules only.
- Preserve backward compatibility for CLI options and output formats.

**Section sources**
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:189-308](file://sanitize-code.js#L189-L308)

## Release Process and Version Management
- Versioning: The project uses semantic versioning reflected in package.json and README changelog.
- Changelog: Maintain a chronological record of changes under the changelog section.
- Distribution: The main entry point is sanitize-code.js; bin entries expose CLI aliases.
- Publishing: Increment version in package.json and update README changelog prior to release.

**Section sources**
- [package.json:2-4](file://package.json#L2-L4)
- [README.md:430-450](file://README.md#L430-L450)

## Community Contribution Opportunities
Beyond adding detection patterns, contributors can:
- Improve false-positive reduction by refining context keywords and regex boundaries.
- Expand multi-language support by adding new file type filters and patterns.
- Enhance the interactive CLI with richer previews and export options.
- Add linting/formatting rules to enforce style consistency.
- Contribute documentation improvements, examples, and tutorials.
- Report bugs and propose feature requests via the issue tracker.

**Section sources**
- [README.md:405-408](file://README.md#L405-L408)
- [package.json:41-44](file://package.json#L41-L44)

## Extending the Tool and Custom Modules
- Extend KNOWN_PATTERNS with new service-specific patterns following the established structure.
- Introduce additional context keywords to improve variable-name-based detection.
- Implement optional modules for specialized environments (e.g., CI/CD, cloud providers) without altering core logic.
- Provide configuration hooks for customizing filters and thresholds.

**Section sources**
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:189-308](file://sanitize-code.js#L189-L308)

## Roadmap and Future Directions
- Reduce false positives further by tightening context matching and entropy thresholds.
- Add export formats for findings and reports to integrate with CI/CD pipelines.
- Support incremental scanning and caching for large repositories.
- Explore machine learning-based heuristics for nuanced secret detection.
- Expand platform-specific integrations and template generators for environment variables.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Tool does not detect secrets:
  - Verify the secret format is distinctive and included in KNOWN_PATTERNS.
  - Use aggressive mode to enable entropy detection.
  - Ensure the file type is processable and not filtered out.
- Unexpected replacements:
  - Review context keywords and refine pattern context.
  - Use dry-run mode to preview changes before applying.
- Performance issues:
  - Increase timeout for large projects.
  - Limit processing to necessary files using include-all options.
- Sensitive files not processed:
  - Confirm they match sensitive file patterns and are flagged for manual review.
- Logging and reports:
  - Check log file location and ensure write permissions.

**Section sources**
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)
- [sanitize-code.js:930-968](file://sanitize-code.js#L930-L968)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

## Conclusion
The Universal Code Sanitizer is a focused, efficient tool for detecting and sanitizing secrets across diverse codebases. Contributors can enhance detection accuracy, improve user experience, and expand platform support while adhering to strict safety and performance standards. Following the guidelines herein ensures reliable, maintainable contributions that benefit the broader developer community.