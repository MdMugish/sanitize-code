# Interactive CLI Guide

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
This guide documents the interactive CLI interface subsystem of the Universal Code Sanitizer. It explains how findings are presented in a compact table with severity indicators, confidence scores, file locations, and code previews; how users make decisions via commands; and how the system parses selections and executes replacements. It also covers the code preview functionality, progress tracking, best practices, common workflows, and troubleshooting tips.

## Project Structure
The project is a single-file Node.js CLI application with a README that documents the interactive mode and a package manifest for installation and bin aliases.

```mermaid
graph TB
A["sanitize-code.js"] --> B["Interactive CLI"]
A --> C["Detection Engine"]
A --> D["Logging & Progress"]
A --> E["Report Generation"]
F["README.md"] --> B
G["package.json"] --> A
```

**Diagram sources**
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)
- [README.md:37-91](file://README.md#L37-L91)
- [package.json:1-51](file://package.json#L1-51)

**Section sources**
- [sanitize-code.js:1470-2115](file://sanitize-code.js#L1470-L2115)
- [README.md:37-91](file://README.md#L37-L91)
- [package.json:1-51](file://package.json#L1-L51)

## Core Components
- Interactive CLI: Presents findings, accepts commands, parses selections, and applies replacements to original files.
- Findings display: Compact table with severity badges, confidence badges, file path, line number, type, and code preview.
- Selection parsing: Supports ranges and lists for replace/ignore commands.
- Code preview: Context around detected secrets for informed decisions.
- Progress tracking: Real-time progress bar and console updates during scanning.
- Logging: File and console logging with configurable verbosity.

**Section sources**
- [sanitize-code.js:1351-1464](file://sanitize-code.js#L1351-L1464)
- [sanitize-code.js:1401-1424](file://sanitize-code.js#L1401-L1424)
- [sanitize-code.js:1380-1399](file://sanitize-code.js#L1380-L1399)
- [sanitize-code.js:1890-1924](file://sanitize-code.js#L1890-L1924)
- [sanitize-code.js:888-892](file://sanitize-code.js#L888-L892)
- [sanitize-code.js:121-153](file://sanitize-code.js#L121-L153)

## Architecture Overview
The interactive subsystem orchestrates scanning, detection, presentation, and replacement in a controlled loop.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "Interactive CLI"
participant Scanner as "File Scanner"
participant Detector as "Detection Engine"
participant Presenter as "Findings Table"
participant Parser as "Selection Parser"
participant Replacer as "Replacer"
User->>CLI : Start CLI
CLI->>Scanner : Enumerate files
Scanner-->>CLI : File list + stats
CLI->>Detector : Analyze files (with timeouts)
Detector-->>CLI : Findings (per file)
CLI->>Presenter : Render compact table
loop Until decision
User->>CLI : Enter command
CLI->>Parser : Parse selection (replace/ignore/range)
Parser-->>CLI : Selected indices
CLI->>Presenter : Optionally preview context
end
CLI->>Replacer : Apply replacements to original files
Replacer-->>CLI : Modified files + report
CLI-->>User : Summary + environment variables
```

**Diagram sources**
- [sanitize-code.js:1620-1826](file://sanitize-code.js#L1620-L1826)
- [sanitize-code.js:1840-1982](file://sanitize-code.js#L1840-L1982)
- [sanitize-code.js:1984-2035](file://sanitize-code.js#L1984-L2035)
- [sanitize-code.js:1401-1424](file://sanitize-code.js#L1401-L1424)

## Detailed Component Analysis

### Interactive CLI and Commands
The interactive loop accepts commands to replace all, replace specific items (with ranges), ignore items, preview context, list findings, or quit. The parser supports comma-separated lists and ranges.

- Available commands:
  - replace all
  - replace 1,3,5-10
  - ignore 2,4,6-8
  - preview 5
  - list
  - quit

- Command parsing:
  - Splits input by commas and whitespace.
  - Expands ranges like 5-10 into individual indices.
  - Validates indices against the total number of findings.

- Execution flow:
  - After parsing, the CLI confirms the selection and writes replacements to original files.
  - Generates a JSON report summarizing replaced and ignored items.

```mermaid
flowchart TD
Start(["Start Interactive Loop"]) --> Prompt["Prompt for command"]
Prompt --> Cmd{"Command Type?"}
Cmd --> |replace all| SelectAll["Select all items"]
Cmd --> |replace N,M-R| ParseReplace["Parse indices and ranges"]
Cmd --> |ignore N,M-R| ParseIgnore["Parse indices and ranges"]
Cmd --> |preview N| ShowPreview["Show code preview"]
Cmd --> |list| ShowTable["Show findings table"]
Cmd --> |quit| Exit["Exit without changes"]
ParseReplace --> Confirm["Confirm selection"]
ParseIgnore --> Confirm
SelectAll --> Confirm
Confirm --> Apply["Apply replacements to original files"]
Apply --> Report["Generate JSON report"]
Report --> End(["Done"])
ShowPreview --> Prompt
ShowTable --> Prompt
Exit --> End
```

**Diagram sources**
- [sanitize-code.js:1875-1961](file://sanitize-code.js#L1875-L1961)
- [sanitize-code.js:1380-1399](file://sanitize-code.js#L1380-L1399)
- [sanitize-code.js:1890-1924](file://sanitize-code.js#L1890-L1924)
- [sanitize-code.js:1984-2035](file://sanitize-code.js#L1984-L2035)

**Section sources**
- [sanitize-code.js:1863-1961](file://sanitize-code.js#L1863-L1961)
- [sanitize-code.js:1380-1399](file://sanitize-code.js#L1380-L1399)
- [sanitize-code.js:1890-1924](file://sanitize-code.js#L1890-L1924)
- [sanitize-code.js:1984-2035](file://sanitize-code.js#L1984-L2035)

### Findings Display System
The compact table shows:
- Index
- Severity badge (CRITICAL/HIGH/MEDIUM/LOW)
- Confidence badge (HIGH/MEDIUM/LOW)
- File path (truncated to fit)
- Line number
- Type
- Code preview (first 55 chars, truncated if needed)

Severity and confidence are color-coded and formatted for readability.

```mermaid
classDiagram
class Finding {
+number globalIndex
+string file
+string type
+string severity
+string confidence
+number line
+string codeLine
+string masked
+string env
}
class Display {
+printFindingsTable(findings)
}
Finding <.. Display : "renders"
```

**Diagram sources**
- [sanitize-code.js:1401-1424](file://sanitize-code.js#L1401-L1424)
- [sanitize-code.js:2170-2179](file://sanitize-code.js#L2170-L2179)

**Section sources**
- [sanitize-code.js:1401-1424](file://sanitize-code.js#L1401-L1424)
- [sanitize-code.js:2170-2179](file://sanitize-code.js#L2170-L2179)

### Code Preview Functionality
Before acting, users can preview the context around a specific finding:
- Shows file, line, type, severity, confidence, masked value, and target environment variable.
- Displays a small window of surrounding lines centered on the finding’s line.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "Interactive CLI"
participant FS as "File System"
User->>CLI : preview N
CLI->>FS : Read file content
FS-->>CLI : Lines
CLI->>CLI : Compute ±3 line window
CLI-->>User : Print context lines with highlighting
```

**Diagram sources**
- [sanitize-code.js:1890-1924](file://sanitize-code.js#L1890-L1924)
- [sanitize-code.js:1904-1918](file://sanitize-code.js#L1904-L1918)

**Section sources**
- [sanitize-code.js:1890-1924](file://sanitize-code.js#L1890-L1924)
- [sanitize-code.js:1904-1918](file://sanitize-code.js#L1904-L1918)

### Progress Tracking and Real-Time Feedback
- Progress bar: Shows percentage and current file being processed.
- Verbose logging: Optional detailed logs per file.
- Summary messages: Scanned, skipped, and found counts.
- Skipped/error files: Listed when verbose or when errors occur.

```mermaid
flowchart TD
ScanStart["Start Scanning"] --> Progress["Update progress bar"]
Progress --> Log["Write progress to console/log"]
Log --> NextFile["Next file"]
NextFile --> Progress
```

**Diagram sources**
- [sanitize-code.js:888-892](file://sanitize-code.js#L888-L892)
- [sanitize-code.js:1657-1658](file://sanitize-code.js#L1657-L1658)
- [sanitize-code.js:1781-1789](file://sanitize-code.js#L1781-L1789)

**Section sources**
- [sanitize-code.js:888-892](file://sanitize-code.js#L888-L892)
- [sanitize-code.js:1657-1658](file://sanitize-code.js#L1657-L1658)
- [sanitize-code.js:1781-1789](file://sanitize-code.js#L1781-L1789)

### Severity and Confidence Levels
- Severity: CRITICAL, HIGH, MEDIUM, LOW
- Confidence: HIGH (known patterns), MEDIUM (context), LOW (entropy)
- The display uses colored badges and icons to communicate risk quickly.

**Section sources**
- [README.md:264-279](file://README.md#L264-L279)
- [sanitize-code.js:1407-1411](file://sanitize-code.js#L1407-L1411)

### Replacement Mechanism
- Builds a per-file replacement map from selected indices.
- Escapes regex special characters before replacement.
- Writes back to the original file and logs modifications.

```mermaid
sequenceDiagram
participant CLI as "Interactive CLI"
participant Map as "Replacements Map"
participant FS as "File System"
CLI->>Map : Build per-file replacements
loop For each file with replacements
CLI->>FS : Read file
FS-->>CLI : Content
CLI->>FS : Replace secrets with process.env.VAR
FS-->>CLI : Updated content
CLI->>FS : Write back to original file
end
```

**Diagram sources**
- [sanitize-code.js:1984-2035](file://sanitize-code.js#L1984-L2035)

**Section sources**
- [sanitize-code.js:1984-2035](file://sanitize-code.js#L1984-L2035)

## Dependency Analysis
- Internal dependencies:
  - readline for interactive input.
  - fs/path/crypto for file operations and hashing.
  - Built-in logging and progress utilities.
- External dependencies: None (single-file CLI).

```mermaid
graph TB
A["sanitize-code.js"] --> B["readline"]
A --> C["fs"]
A --> D["path"]
A --> E["crypto"]
A --> F["console/log"]
```

**Diagram sources**
- [sanitize-code.js:72-76](file://sanitize-code.js#L72-L76)

**Section sources**
- [sanitize-code.js:72-76](file://sanitize-code.js#L72-L76)

## Performance Considerations
- Timeout protection: Per-file timeout prevents hanging on large or problematic files.
- Early termination: Skips binary, oversized, and excessive-line files.
- Safe limits: Limits matches per pattern and content length to avoid regex hangs.
- Verbosity: Use verbose mode to diagnose slow files; adjust timeout as needed.

Practical tips:
- Increase timeout for very large projects: --timeout=10
- Use --dry-run to estimate impact before applying changes.
- Use --aggressive cautiously; it increases false positives and processing time.

**Section sources**
- [sanitize-code.js:158-184](file://sanitize-code.js#L158-L184)
- [sanitize-code.js:936-959](file://sanitize-code.js#L936-L959)
- [sanitize-code.js:2125-2130](file://sanitize-code.js#L2125-L2130)
- [sanitize-code.js:2140-2141](file://sanitize-code.js#L2140-L2141)
- [README.md:237-239](file://README.md#L237-L239)

## Troubleshooting Guide
Common issues and resolutions:
- Project path not found or not a directory:
  - Verify the path exists and is a directory.
- Permission errors when writing:
  - Ensure write permissions to the project directory.
- Files skipped due to binary or size:
  - Review skipped files list; adjust filters or increase timeout if needed.
- Unexpected errors during processing:
  - Check the log file for details; re-run with --verbose for more context.
- Timeout exceeded:
  - Increase --timeout or exclude large files from scanning.
- Dry run vs. auto mode confusion:
  - Use --dry-run to preview changes; use --auto to apply without prompts.

**Section sources**
- [sanitize-code.js:1593-1601](file://sanitize-code.js#L1593-L1601)
- [sanitize-code.js:1686-1698](file://sanitize-code.js#L1686-L1698)
- [sanitize-code.js:1700-1721](file://sanitize-code.js#L1700-L1721)
- [sanitize-code.js:1767-1776](file://sanitize-code.js#L1767-L1776)
- [sanitize-code.js:1474-1486](file://sanitize-code.js#L1474-L1486)

## Conclusion
The interactive CLI subsystem provides a safe, transparent, and efficient way to review and replace secrets. Its compact findings table, robust selection parsing, and code preview enable informed decisions. With progress tracking, logging, and timeout protections, it scales to large projects while minimizing risk.

## Appendices

### Practical Examples of Commands
- Replace all: replace all
- Replace specific items: replace 1,3,5-10
- Ignore items: ignore 2,4,6-8
- Preview context: preview 5
- Show findings again: list
- Quit without changes: quit

**Section sources**
- [sanitize-code.js:1863-1871](file://sanitize-code.js#L1863-L1871)

### Best Practices for Reviewing Findings
- Always review the findings table before confirming.
- Use preview to examine context and ensure the secret is truly hardcoded.
- Prefer replace over ignore when in doubt.
- Add environment variables listed in the final summary to your .env file.
- Commit your code before running the sanitizer.

**Section sources**
- [README.md:368-376](file://README.md#L368-L376)
- [sanitize-code.js:2097-2112](file://sanitize-code.js#L2097-L2112)