# Sensitive File Detection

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
This document explains the sensitive file detection phase (Phase 4) of the Universal Code Sanitizer. The system identifies files that may contain secrets but should not be automatically processed due to their sensitive nature. Instead, these files are flagged for manual review to prevent accidental exposure during automated sanitization.

The detection focuses on 150+ sensitive file patterns covering:
- Environment files (e.g., .env.*, .env.local)
- Private keys and certificates (*.pem, *.key, *.p12, *.pfx, *.jks, *.cer, *.crt)
- SSH files (id_rsa, id_dsa, id_ecdsa, id_ed25519, *.pub, known_hosts, authorized_keys)
- Credentials files (credentials, credentials.json, secrets.json/yaml/xml/properties)
- Platform-specific configuration files (iOS .xcconfig/.entitlements, Android local.properties/signing.properties, keystore files)
- Backend framework files (Rails master.key, credentials.yml.enc, application-prod.*.yml/properties)
- DevOps and infrastructure files (kubeconfig, terraform tfstate, vault passwords)

Why certain files are flagged:
- Risk of exposure: These files often contain secrets that, if leaked, could compromise accounts, infrastructure, or applications.
- Manual verification necessity: Automated replacement could break deployments or misconfigure systems if secrets are incorrectly altered.
- Security implications: Modifying sensitive files without context can lead to downtime, misconfiguration, or unauthorized access.

## Project Structure
The sanitizer is a single-file Node.js application with modularized logic:
- Configuration constants for skip lists, processable files, and sensitive patterns
- File discovery and filtering
- Four-phase detection engine (patterns, context, entropy, sensitive files)
- Interactive CLI and reporting

```mermaid
graph TB
A["sanitize-code.js"] --> B["Configuration<br/>skipDirs, skipFiles,<br/>processExtensions, processFilenames"]
A --> C["SENSITIVE_FILE_PATTERNS<br/>Regex patterns"]
A --> D["File Discovery<br/>getAllFiles()"]
A --> E["Sensitive File Check<br/>isSensitiveFile()"]
A --> F["Detection Engine<br/>Phases 1-3"]
A --> G["Interactive CLI<br/>printSensitiveFiles()"]
A --> H["Reporting<br/>generateReport()"]
```

**Diagram sources**
- [sanitize-code.js:677-795](file://sanitize-code.js#L677-L795)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1426-1433](file://sanitize-code.js#L1426-L1433)

**Section sources**
- [sanitize-code.js:190-308](file://sanitize-code.js#L190-L308)
- [sanitize-code.js:677-795](file://sanitize-code.js#L677-L795)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1426-1433](file://sanitize-code.js#L1426-L1433)

## Core Components
- SENSITIVE_FILE_PATTERNS: A comprehensive list of regex patterns that match sensitive filenames and paths. These patterns cover environment files, cryptographic keys, SSH artifacts, credentials, platform-specific configs, and DevOps artifacts.
- isSensitiveFile(): Determines whether a given file path matches any sensitive pattern. Files identified as sensitive are excluded from content scanning and replacement.
- File Discovery and Filtering: The scanner enumerates files, applies skip lists and extension filters, and marks sensitive files for manual review.
- Reporting and CLI: The CLI prints a dedicated “Sensitive Files Detected” section and a summary in the JSON report.

Key behaviors:
- Sensitive files are not processed for secret replacement.
- Sensitive files are listed for manual review and should not be shared.
- JSON files are treated specially and added to a manual review list.

**Section sources**
- [sanitize-code.js:677-795](file://sanitize-code.js#L677-L795)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)
- [sanitize-code.js:1661-1666](file://sanitize-code.js#L1661-L1666)
- [sanitize-code.js:1261-1276](file://sanitize-code.js#L1261-L1276)
- [sanitize-code.js:1426-1433](file://sanitize-code.js#L1426-L1433)

## Architecture Overview
The sensitive file detection integrates into the four-phase detection pipeline. It runs alongside phases 1–3 and acts as a gatekeeper for files that should not be automatically modified.

```mermaid
sequenceDiagram
participant Scanner as "File Scanner"
participant Filter as "File Filter"
participant Detector as "Detection Engine"
participant Reporter as "Reporter"
Scanner->>Filter : Enumerate files
Filter->>Filter : Apply skip lists and extensions
Filter->>Detector : Pass non-sensitive files
Detector->>Detector : Phases 1–3 (patterns/context/entropy)
Detector-->>Reporter : Findings and processed files
Filter->>Reporter : Sensitive files (not processed)
Reporter-->>Scanner : Summary and lists
```

**Diagram sources**
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1661-1666](file://sanitize-code.js#L1661-L1666)
- [sanitize-code.js:1261-1276](file://sanitize-code.js#L1261-L1276)

## Detailed Component Analysis

### Sensitive File Pattern Matching Algorithm
The algorithm evaluates each file against a curated set of regex patterns. It checks both the basename and the full relative path to maximize coverage.

- Pattern categories:
  - Environment files: .env, .env.local, .env.development, .env.production, .env.staging, and variants
  - Cryptographic keys and certs: *.pem, *.key, *.p12, *.pfx, *.jks, *.keystore, *.cer, *.crt
  - SSH artifacts: id_rsa, id_dsa, id_ecdsa, id_ed25519, *.pub, known_hosts, authorized_keys
  - Credentials: credentials, credentials.json, secrets.json/yaml/xml/properties, .htpasswd, .netrc, .pgpass, .my.cnf
  - Cloud provider configs: google-services.json, GoogleService-Info.plist, firebase.*.json, service-account.*.json, gcp-credentials.*.json, aws-credentials
  - iOS/macOS: .xcconfig, .entitlements, ExportOptions.plist, production/staging/debug/release variants, Pods-* variants
  - Android: local.properties, signing.properties, keystore.properties, google-services.json, agconnect-services.json, *.keystore, *.jks, proguard rules, gradle.properties, BuildConfig.java
  - Backend/framework: application-prod.*.yml/yaml/properties, config.prod.*.(js/ts/json/yml/yaml), settings.prod.(py/json/yml/yaml), database.yml, secrets.yml, master.key, credentials.yml.enc
  - Mobile provisioning: .mobileprovision, .p8
  - Infrastructure: .tfstate, .tfstate.backup, terraform.tfvars, kubeconfig, .kube/config, vault passwords, ansible vault
  - DevOps: .docker/config.json, .npmrc, .yarnrc
  - History files: .bash_history, .zsh_history, .node_repl_history, .python_history
  - Sanitizer’s own files: sanitizer-log-*.txt, sanitization-report*.json

- Matching logic:
  - isSensitiveFile(filePath) tests each pattern against the basename and relative path.
  - If any pattern matches, the file is marked as sensitive and excluded from content scanning.

Security rationale:
- Prevents accidental modification of sensitive files that could break deployments or expose secrets.
- Ensures that files containing secrets are reviewed manually before any action.

**Section sources**
- [sanitize-code.js:677-795](file://sanitize-code.js#L677-L795)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)

### Why Certain Files Are Flagged for Manual Review
- Risk of exposure: Files like .env, .pem, credentials.json, and SSH keys often contain secrets that could be exploited if leaked.
- Potential data exposure risks: Modifying these files automatically could expose secrets or render systems unusable.
- Context-dependent sensitivity: Some files (e.g., iOS .entitlements, Android keystore files) require deep contextual understanding to avoid breaking builds or deployments.
- Regulatory and policy compliance: Many organizations require manual approval for changes to sensitive configuration files.

Manual verification steps:
- Inspect the file contents and determine if secrets are present.
- Remove or obfuscate secrets manually.
- Replace with placeholders or environment variable references.
- Add the required environment variables to a .env file.

**Section sources**
- [sanitize-code.js:1661-1666](file://sanitize-code.js#L1661-L1666)
- [sanitize-code.js:1261-1276](file://sanitize-code.js#L1261-L1276)
- [README.md:574-583](file://README.md#L574-L583)

### Platform-Specific Sensitive Files
- iOS/macOS:
  - .xcconfig files (Xcode configuration, including production/staging/debug variants)
  - .entitlements files (App entitlements)
  - ExportOptions.plist (Build export configuration)
- Android:
  - local.properties (Android SDK paths, sometimes keys)
  - signing.properties and keystore.properties (Signing configurations)
  - google-services.json and agconnect-services.json (Platform service configs)
  - *.keystore and *.jks (Java keystores)
  - proguard-rules.*.pro (ProGuard configuration)
  - gradle.properties (Gradle settings)
  - BuildConfig.java (Generated build config)
- Backend/Frameworks:
  - Rails master.key, credentials.yml.enc, secrets.yml, database.yml
  - application-prod.*.yml/properties (Spring/other framework prod configs)
- DevOps/Infrastructure:
  - kubeconfig and .kube/config (Kubernetes)
  - .tfstate and .tfstate.backup (Terraform)
  - terraform.tfvars (Terraform variables)
  - .docker/config.json (Docker credentials)
  - .npmrc and .yarnrc (NPM/Yarn registry credentials)
  - Vault passwords and Ansible vault files

**Section sources**
- [sanitize-code.js:717-795](file://sanitize-code.js#L717-L795)

### Handling of Sensitive Files in the Overall Workflow
- During discovery, sensitive files are identified and excluded from content scanning.
- The CLI prints a dedicated “Sensitive Files Detected” section with a warning not to share these files.
- The JSON report includes a list of sensitive files found.
- JSON files are treated separately and added to a manual review list to avoid false positives.

```mermaid
flowchart TD
Start(["Scan Files"]) --> CheckSensitive["Check Sensitive Pattern"]
CheckSensitive --> IsSensitive{"Matches Sensitive Pattern?"}
IsSensitive --> |Yes| Flag["Flag for Manual Review<br/>Do Not Process"]
IsSensitive --> |No| Process["Process File<br/>Phases 1–3"]
Flag --> Report["Include in Report"]
Process --> Detect["Detect Secrets"]
Detect --> Replace["Replace (if selected)"]
Replace --> End(["Complete"])
Report --> End
```

**Diagram sources**
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)
- [sanitize-code.js:1661-1666](file://sanitize-code.js#L1661-L1666)
- [sanitize-code.js:1426-1433](file://sanitize-code.js#L1426-L1433)

**Section sources**
- [sanitize-code.js:1661-1666](file://sanitize-code.js#L1661-L1666)
- [sanitize-code.js:1426-1433](file://sanitize-code.js#L1426-L1433)
- [sanitize-code.js:1261-1276](file://sanitize-code.js#L1261-L1276)

## Dependency Analysis
The sensitive file detection depends on:
- Configuration constants for skip lists and processable files
- File system utilities for enumeration and filtering
- Reporting utilities for displaying sensitive files and generating summaries

```mermaid
graph TB
CFG["CONFIG<br/>skipDirs, skipFiles, skipExtensions"] --> Filter["File Filter"]
PAT["SENSITIVE_FILE_PATTERNS"] --> Match["Pattern Matcher"]
Filter --> Match
Match --> Mark["Mark Sensitive Files"]
Mark --> Report["Reporter"]
```

**Diagram sources**
- [sanitize-code.js:190-308](file://sanitize-code.js#L190-L308)
- [sanitize-code.js:677-795](file://sanitize-code.js#L677-L795)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)

**Section sources**
- [sanitize-code.js:190-308](file://sanitize-code.js#L190-L308)
- [sanitize-code.js:677-795](file://sanitize-code.js#L677-L795)
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)

## Performance Considerations
- Pattern evaluation cost: The sensitive file check iterates through a fixed list of patterns per file. The number of patterns is manageable and does not significantly impact performance.
- Early termination: Once a pattern matches, the loop continues to the next file, minimizing overhead.
- File filtering: Sensitive files are excluded from content scanning, reducing overall processing time.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Unexpectedly processed sensitive files:
  - Verify that the file name or path matches a sensitive pattern. Adjust patterns if necessary.
- Missing sensitive files in the report:
  - Ensure the file name or path aligns with the patterns. Add new patterns if needed.
- False positives:
  - The patterns are designed to be precise. If a non-sensitive file is flagged, refine the pattern to avoid matching unintended files.

Best practices:
- Review the “Sensitive Files Detected” list before sharing code.
- Manually inspect and redact secrets from sensitive files.
- Add environment variables to a .env file and update deployment configurations accordingly.

**Section sources**
- [sanitize-code.js:1426-1433](file://sanitize-code.js#L1426-L1433)
- [sanitize-code.js:1261-1276](file://sanitize-code.js#L1261-L1276)

## Conclusion
The sensitive file detection phase ensures that files containing secrets are not automatically processed, reducing the risk of exposure and misconfiguration. By flagging these files for manual review, the sanitizer maintains a strong security posture while preserving flexibility for complex environments. Always verify sensitive files manually and add required environment variables to secure your deployments.