# Architecture Overview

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

## Introduction
This document describes the architecture of the Universal Code Sanitizer’s four-phase detection engine. It explains how the system discovers files, filters them, detects secrets across multiple phases, analyzes confidence and severity, and finally applies in-place modifications with comprehensive reporting and logging. The document also highlights the modular design patterns used (strategy-like detection methods, chain-of-responsibility across phases, and observer-like progress reporting) and outlines system boundaries, component interactions, and integration points with the file system and CLI.

## Project Structure
The project is a single-file Node.js CLI application with a focused, cohesive architecture:
- sanitize-code.js: Main executable containing all logic (file discovery, detection engine, analysis, CLI, output/reporting).
- README.md: High-level documentation, architecture diagrams, and usage guidance.
- package.json: NPM metadata and bin entry for CLI invocation.

```mermaid
graph TB
A["sanitize-code.js"] --> B["CLI Entrypoint"]
A --> C["File System Scanner"]
A --> D["Detection Engine"]
A --> E["Analysis & Scoring"]
A --> F["Interactive CLI"]
A --> G["Output & Reporting"]
H["README.md"] -.-> B
I["package.json"] -.-> B
```

**Diagram sources**
- [sanitize-code.js:1470-2309](file://sanitize-code.js#L1470-L2309)
- [README.md:37-91](file://README.md#L37-L91)
- [package.json:1-51](file://package.json#L1-L51)

**Section sources**
- [README.md:37-91](file://README.md#L37-L91)
- [package.json:1-51](file://package.json#L1-L51)

## Core Components
- Input Layer: File discovery and filtering (directories, files, extensions, sizes, and sensitive files).
- Detection Engine: Four-phase detection (known patterns, context analysis, entropy detection, sensitive file identification).
- Analysis Layer: Confidence scoring and severity classification.
- Interactive CLI: User-driven selection and confirmation.
- Output Layer: In-place file modification, JSON report, log file, and environment variable list.

**Section sources**
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)

## Architecture Overview
The system follows a pipeline architecture with clear phase boundaries and modular components. The flow progresses from file discovery through interactive review to replacement and reporting.

```mermaid
graph TB
subgraph "Input Layer"
A1["Project Directory"] --> A2["File Discovery"]
A2 --> A3["Filter: Skip/Directories"]
A3 --> A4["Filter: Skip/Files"]
A3 --> A5["Filter: Skip/Extensions"]
A3 --> A6["Filter: Process/Extensions"]
A3 --> A7["Filter: Process/Filenames"]
A3 --> A8["Sensitive Files"]
end
subgraph "Detection Engine"
A6 --> D1["Phase 1: Known Patterns"]
A6 --> D2["Phase 2: Context Analysis"]
A6 --> D3["Phase 3: Entropy Detection"]
A8 --> D4["Phase 4: Sensitive Files"]
D1 --> D5["Findings"]
D2 --> D5
D3 --> D5
D4 --> D6["Flag for Manual Review"]
end
subgraph "Analysis Layer"
D5 --> AN1["Confidence Scoring"]
D5 --> AN2["Severity Classification"]
end
subgraph "Interactive CLI"
AN2 --> I1["Display Findings Table"]
I1 --> I2["User Decision"]
I2 --> I3["Replace All"]
I2 --> I4["Selective Replace"]
I2 --> I5["Selective Ignore"]
I2 --> I6["Preview"]
end
subgraph "Output Layer"
I3 --> O1["Apply Replacements"]
I4 --> O1
I5 --> O1
O1 --> O2["Modify Original Files"]
O1 --> O3["Generate JSON Report"]
O1 --> O4["Create Log File"]
O1 --> O5["Environment Variable List"]
end
```

**Diagram sources**
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)

## Detailed Component Analysis

### Input Layer: File Discovery and Filtering
- Directory traversal with skip lists for common build artifacts, caches, IDE folders, and version control directories.
- File filtering by extension and filename heuristics; binary and large files are skipped.
- Sensitive files (environment, keys, credentials) are flagged for manual review and not processed.
- JSON files are skipped and listed for manual review to reduce false positives.

```mermaid
flowchart TD
Start(["Start"]) --> ReadDir["Read Directory Entries"]
ReadDir --> IsDir{"Entry is Directory?"}
IsDir --> |Yes| SkipDir{"Skip Directory?"}
SkipDir --> |Yes| ReadDir
SkipDir --> |No| Recurse["Recurse Into Subdirectory"] --> ReadDir
IsDir --> |No| IsFile{"Entry is File?"}
IsFile --> |No| ReadDir
IsFile --> |Yes| SkipFile{"Skip File?"}
SkipFile --> |Yes| ReadDir
SkipFile --> |No| CheckExt{"Skip Extension?"}
CheckExt --> |Yes| ReadDir
CheckExt --> |No| SizeCheck{"Size OK?"}
SizeCheck --> |No| ReadDir
SizeCheck --> |Yes| Sensitive{"Sensitive File?"}
Sensitive --> |Yes| MarkSensitive["Mark for Manual Review"] --> ReadDir
Sensitive --> |No| Process["Add to Process List"] --> ReadDir
ReadDir --> End(["Done"])
```

**Diagram sources**
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)

**Section sources**
- [sanitize-code.js:190-308](file://sanitize-code.js#L190-L308)
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)

### Detection Engine: Four-Phase Secret Detection
- Phase 1: Known patterns using 150+ service-specific regex patterns with distinctive formats and optional context checks.
- Phase 2: Context-aware detection scanning variable assignments for secret-suggesting names.
- Phase 3: Entropy detection (aggressive mode) targeting high-entropy strings with contextual validation.
- Phase 4: Sensitive file identification for manual review.

```mermaid
sequenceDiagram
participant FS as "File System"
participant Scanner as "File Scanner"
participant Detector as "Detection Engine"
participant Ph1 as "Known Patterns"
participant Ph2 as "Context Analysis"
participant Ph3 as "Entropy Detection"
participant Ph4 as "Sensitive Files"
FS->>Scanner : "Enumerate Files"
Scanner->>Detector : "Content + Metadata"
Detector->>Ph1 : "Regex Match"
Ph1-->>Detector : "High-confidence Matches"
Detector->>Ph2 : "Assignment Scan"
Ph2-->>Detector : "Medium-confidence Matches"
Detector->>Ph3 : "String Scan (Aggressive)"
Ph3-->>Detector : "Low-confidence Matches"
Detector->>Ph4 : "Sensitive File Check"
Ph4-->>Detector : "Flag for Manual Review"
Detector-->>Scanner : "Findings List"
```

**Diagram sources**
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)

**Section sources**
- [sanitize-code.js:314-609](file://sanitize-code.js#L314-L609)
- [sanitize-code.js:615-674](file://sanitize-code.js#L615-L674)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)

### Analysis Layer: Confidence Scoring and Severity Classification
- Confidence levels: HIGH (known patterns), MEDIUM (context), LOW (entropy).
- Severity levels: CRITICAL, HIGH, MEDIUM, LOW.
- Scoring and classification occur during detection and are stored with each finding.

```mermaid
flowchart TD
A["Findings"] --> B["Assign Confidence"]
B --> C{"Method"}
C --> |Known Patterns| D["HIGH"]
C --> |Context Analysis| E["MEDIUM"]
C --> |Entropy| F["LOW"]
D --> G["Severity Mapping"]
E --> G
F --> G
G --> H["CRITICAL/HIGH/MEDIUM/LOW"]
```

**Diagram sources**
- [sanitize-code.js:1060-1127](file://sanitize-code.js#L1060-L1127)
- [sanitize-code.js:2170-2247](file://sanitize-code.js#L2170-L2247)

**Section sources**
- [sanitize-code.js:1060-1127](file://sanitize-code.js#L1060-L1127)
- [sanitize-code.js:2170-2247](file://sanitize-code.js#L2170-L2247)

### Interactive CLI: Selection and Confirmation
- Displays a compact findings table with severity and confidence indicators.
- Supports commands: replace all, selective replace, selective ignore, preview, list, quit.
- Requires explicit confirmation before applying in-place modifications.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "Interactive CLI"
participant Table as "Findings Table"
participant Selector as "Selection Parser"
participant Confirm as "Confirmation"
User->>CLI : "Start"
CLI->>Table : "Render Table"
User->>CLI : "Command"
CLI->>Selector : "Parse Selection"
Selector-->>CLI : "Selected Indices"
User->>CLI : "preview N"
CLI-->>User : "Show Context"
User->>CLI : "replace/ignore"
CLI->>Confirm : "Prompt for Confirmation"
Confirm-->>CLI : "Yes/No"
CLI-->>User : "Summary & Apply Changes"
```

**Diagram sources**
- [sanitize-code.js:1401-1464](file://sanitize-code.js#L1401-L1464)
- [sanitize-code.js:1840-1982](file://sanitize-code.js#L1840-L1982)
- [sanitize-code.js:1984-2035](file://sanitize-code.js#L1984-L2035)

**Section sources**
- [sanitize-code.js:1401-1464](file://sanitize-code.js#L1401-L1464)
- [sanitize-code.js:1840-1982](file://sanitize-code.js#L1840-L1982)
- [sanitize-code.js:1984-2035](file://sanitize-code.js#L1984-L2035)

### Output Layer: In-Place Modification, Reporting, and Logging
- Applies replacements to original files based on user selection.
- Generates a JSON report and a human-readable summary.
- Creates a log file in the parent directory of the project.
- Lists required environment variables for deployment.

```mermaid
flowchart TD
Start(["Apply Replacements"]) --> BuildMap["Build Replacements Map"]
BuildMap --> Iterate["Iterate Over Files"]
Iterate --> Replace["Replace Secrets in Content"]
Replace --> Write["Write Back to Original File"]
Write --> Report["Generate JSON Report"]
Report --> Log["Append to Log File"]
Log --> Env["List Required Env Variables"]
Env --> Done(["Complete"])
```

**Diagram sources**
- [sanitize-code.js:1984-2035](file://sanitize-code.js#L1984-L2035)
- [sanitize-code.js:2037-2079](file://sanitize-code.js#L2037-L2079)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

**Section sources**
- [sanitize-code.js:1984-2035](file://sanitize-code.js#L1984-L2035)
- [sanitize-code.js:2037-2079](file://sanitize-code.js#L2037-L2079)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

### Modular Design Patterns
- Strategy-like detection methods: Each detection phase encapsulates a distinct method (known patterns, context analysis, entropy) with configurable behavior (aggressive mode).
- Chain of responsibility across phases: Results from earlier phases feed into later ones, culminating in a unified findings list.
- Observer-like progress reporting: Real-time progress bars and logging provide continuous feedback during scanning and processing.

```mermaid
classDiagram
class FileDiscovery {
+getAllFiles(dirPath)
+shouldProcessFile(path)
+isSensitiveFile(path)
}
class DetectionEngine {
+sanitizeContent(content, filePath, options)
+detectSecretsOnlySync(content, filePath, options)
}
class AnalysisLayer {
+classifySeverity(findings)
+scoreConfidence(findings)
}
class InteractiveCLI {
+printFindingsTable(findings)
+ask(command)
+parseSelection(input, max)
}
class OutputLayer {
+generateReport(results, outputPath)
+writeLogs()
}
FileDiscovery --> DetectionEngine : "provides content"
DetectionEngine --> AnalysisLayer : "produces findings"
AnalysisLayer --> InteractiveCLI : "displays findings"
InteractiveCLI --> OutputLayer : "applies changes"
OutputLayer --> FileDiscovery : "writes back to files"
```

**Diagram sources**
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)
- [sanitize-code.js:1401-1464](file://sanitize-code.js#L1401-L1464)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

**Section sources**
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1031-1190](file://sanitize-code.js#L1031-L1190)
- [sanitize-code.js:2121-2301](file://sanitize-code.js#L2121-L2301)
- [sanitize-code.js:1401-1464](file://sanitize-code.js#L1401-L1464)
- [sanitize-code.js:1196-1349](file://sanitize-code.js#L1196-L1349)

## Dependency Analysis
- Internal dependencies: The main module orchestrates scanning, detection, analysis, CLI, and output.
- External dependencies: Uses Node.js built-ins (fs, path, crypto, readline) and standard logging facilities.
- CLI integration: package.json exposes bin entries for easy invocation.

```mermaid
graph LR
A["sanitize-code.js"] --> B["fs"]
A --> C["path"]
A --> D["crypto"]
A --> E["readline"]
F["package.json"] --> G["bin entry"]
G --> A
```

**Diagram sources**
- [sanitize-code.js:72-76](file://sanitize-code.js#L72-L76)
- [package.json:6-9](file://package.json#L6-L9)

**Section sources**
- [sanitize-code.js:72-76](file://sanitize-code.js#L72-L76)
- [package.json:6-9](file://package.json#L6-L9)

## Performance Considerations
- Timeout protection: Per-file timeouts prevent stalls on large or problematic files.
- Early filtering: Binary, large, and skip-listed files are excluded early to reduce load.
- Regex limits: Pattern execution is bounded to avoid excessive backtracking.
- Entropy threshold tuning: Adjustable thresholds balance sensitivity vs. false positives.
- Line count caps: Extremely large files are skipped to maintain responsiveness.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Binary files not processed: Ensure they are not included by mistake; they are filtered by extension and null-byte detection.
- Too many skipped files: Verify directory exclusions and file size limits.
- Timeout warnings: Increase timeout with the --timeout option.
- Aggressive mode false positives: Disable aggressive mode or review findings carefully.
- Permission errors: Ensure read/write permissions for target files and project directory.

**Section sources**
- [sanitize-code.js:1725-1777](file://sanitize-code.js#L1725-L1777)
- [sanitize-code.js:1470-1587](file://sanitize-code.js#L1470-L1587)

## Conclusion
The Universal Code Sanitizer implements a robust, modular four-phase detection engine integrated with an interactive CLI and comprehensive output/reporting. Its design emphasizes safety (skipping sensitive files, dry runs, confirmation), performance (early filtering, timeouts, regex limits), and transparency (logging, reports, environment variable lists). The architecture cleanly separates concerns across input, detection, analysis, and output layers, enabling future enhancements and maintenance.