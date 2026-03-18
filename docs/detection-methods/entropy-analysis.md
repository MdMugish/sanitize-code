# Entropy Analysis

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
This document explains the entropy analysis phase (Phase 3) of the sanitizer’s four-phase detection engine. It focuses on high-randomness string detection using Shannon entropy to identify strings that are likely secrets. The document covers the entropy calculation algorithm, the entropy threshold (minEntropy: 3.5), the aggressive mode sensitivity toggle, and practical guidance for tuning thresholds across projects and security requirements.

## Project Structure
The sanitizer is a single-file Node.js application with a modular internal design:
- Configuration constants define thresholds and behavior (including minEntropy).
- A dedicated entropy module computes Shannon entropy and applies heuristics.
- The detection pipeline integrates entropy checks during Phase 3, with aggressive mode enabling broader scanning.

```mermaid
graph TB
A["sanitize-code.js"] --> B["Configuration<br/>minEntropy, minSecretLength,<br/>maxSecretLength"]
A --> C["Entropy Module<br/>calculateEntropy()<br/>isHighEntropy()"]
A --> D["Detection Pipeline<br/>Phase 3: Entropy"]
A --> E["CLI Options<br/>--aggressive"]
B --> D
C --> D
E --> D
```

**Diagram sources**
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)
- [sanitize-code.js:1131-1173](file://sanitize-code.js#L1131-L1173)
- [sanitize-code.js:1477-1487](file://sanitize-code.js#L1477-L1487)

**Section sources**
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)
- [sanitize-code.js:1131-1173](file://sanitize-code.js#L1131-L1173)
- [sanitize-code.js:1477-1487](file://sanitize-code.js#L1477-L1487)

## Core Components
- Configuration constants:
  - minEntropy: 3.5
  - minSecretLength: 8
  - maxSecretLength: 500
- Entropy calculation:
  - calculateEntropy(): Computes Shannon entropy from character frequencies.
  - isHighEntropy(): Applies length bounds, uniqueness thresholds, and pattern heuristics before comparing against minEntropy.

These components underpin the entropy phase, enabling detection of high-entropy strings that often indicate secrets.

**Section sources**
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)

## Architecture Overview
Entropy detection participates in the sanitizer’s four-phase detection engine. In aggressive mode, the sanitizer scans for quoted strings and flags those exceeding the entropy threshold, with additional context checks to reduce false positives.

```mermaid
sequenceDiagram
participant Scanner as "File Scanner"
participant Detector as "Entropy Detector"
participant Heur as "Heuristics"
participant Threshold as "minEntropy=3.5"
participant Reporter as "Finding Reporter"
Scanner->>Detector : Extract quoted strings
Detector->>Heur : Apply length/uniqueness filters
Heur-->>Detector : Pass/Fail
Detector->>Threshold : Compare entropy vs threshold
Threshold-->>Detector : Pass/Fail
Detector-->>Reporter : Record finding (MEDIUM severity, LOW confidence)
```

**Diagram sources**
- [sanitize-code.js:1131-1173](file://sanitize-code.js#L1131-L1173)
- [sanitize-code.js:820-840](file://sanitize-code.js#L820-L840)
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)

## Detailed Component Analysis

### Shannon Entropy Calculation
Shannon entropy measures the unpredictability of a string’s character distribution. The implementation:
- Builds a character frequency map.
- Computes probability p for each character.
- Sums p * log2(p) across all characters.
- Returns the negative sum.

```mermaid
flowchart TD
Start(["Function Entry"]) --> CheckEmpty["Check empty/null input"]
CheckEmpty --> |Empty| ReturnZero["Return 0"]
CheckEmpty --> |Not Empty| BuildFreq["Build character frequency map"]
BuildFreq --> Iterate["Iterate over frequencies"]
Iterate --> ComputeP["Compute p = freq[char] / length"]
ComputeP --> UpdateEntropy["entropy -= p * log2(p)"]
UpdateEntropy --> Iterate
Iterate --> |Done| ReturnEntropy["Return entropy"]
```

**Diagram sources**
- [sanitize-code.js:801-818](file://sanitize-code.js#L801-L818)

**Section sources**
- [sanitize-code.js:801-818](file://sanitize-code.js#L801-L818)

### High-Entropy Detection Heuristics
Before comparing against the threshold, the sanitizer applies several heuristics to reduce false positives:
- Length bounds: strings shorter than minSecretLength or longer than maxSecretLength are skipped.
- Uniqueness threshold: if fewer than 30% of characters are unique, the string is skipped.
- Pattern exclusions: pure digits, pure letters, snake_case, kebab-case, and CONSTANT_CASE are skipped.

Only if all heuristics pass does the sanitizer compare the computed entropy to minEntropy.

```mermaid
flowchart TD
Start(["Function Entry"]) --> LenCheck["Length within bounds?"]
LenCheck --> |No| RejectLen["Reject"]
LenCheck --> |Yes| UniqueCheck["Unique chars ≥ 30%?"]
UniqueCheck --> |No| RejectUniq["Reject"]
UniqueCheck --> |Yes| PatternCheck["Excluded pattern?"]
PatternCheck --> |Yes| RejectPattern["Reject"]
PatternCheck --> |No| EntropyCheck["Entropy ≥ minEntropy?"]
EntropyCheck --> |No| RejectEntropy["Reject"]
EntropyCheck --> |Yes| Accept["Accept"]
```

**Diagram sources**
- [sanitize-code.js:820-840](file://sanitize-code.js#L820-L840)
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)

**Section sources**
- [sanitize-code.js:820-840](file://sanitize-code.js#L820-L840)
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)

### Aggressive Mode and Sensitivity
Aggressive mode enables broader entropy detection:
- Scans for quoted strings with a minimum length and applies stricter entropy thresholds.
- Uses a higher entropy threshold (4.0) for initial filtering.
- Requires contextual keywords nearby to raise confidence and severity classification.

Aggressive mode increases sensitivity but also the risk of false positives.

```mermaid
sequenceDiagram
participant CLI as "CLI Option"
participant Detector as "Entropy Detector"
participant Heur as "Heuristics"
participant Threshold as "minEntropy=4.0"
participant Context as "Context Keyword Check"
CLI-->>Detector : --aggressive enabled
Detector->>Heur : Apply length/uniqueness filters
Heur-->>Detector : Pass/Fail
Detector->>Threshold : Compare entropy vs 4.0
Threshold-->>Detector : Pass/Fail
Detector->>Context : Check nearby secret-related keyword
Context-->>Detector : Keyword found?
Detector-->>Detector : Assign MEDIUM severity, LOW confidence
```

**Diagram sources**
- [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)
- [sanitize-code.js:820-840](file://sanitize-code.js#L820-L840)

**Section sources**
- [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)
- [sanitize-code.js:820-840](file://sanitize-code.js#L820-L840)

### Relationship Between String Length, Character Diversity, and Entropy
- Longer strings generally increase entropy unless they repeat characters.
- Higher character diversity (more unique characters) increases entropy.
- The uniqueness threshold (30%) ensures strings with low diversity are rejected early.

Practical implications:
- Short strings (< minSecretLength) are unlikely to be secrets.
- Strings with very few unique characters are unlikely to be secrets.
- Extremely long strings (> maxSecretLength) are filtered out to avoid scanning large blobs.

**Section sources**
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)
- [sanitize-code.js:820-840](file://sanitize-code.js#L820-L840)

### Examples of High-Entropy Strings That Trigger Detection
The sanitizer flags high-entropy strings when they appear in quoted contexts and meet the entropy threshold. Typical examples include:
- Long randomized strings (e.g., randomly generated keys, tokens).
- Cryptographic material represented as strings.
- Base64-like or hex-like sequences that lack obvious patterns.

These are reported with MEDIUM severity and LOW confidence, often accompanied by a nearby context keyword to improve confidence.

**Section sources**
- [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)

### Tuning Entropy Thresholds for Different Projects
- Default threshold: minEntropy = 3.5.
- Aggressive mode: uses a stricter threshold (4.0) and requires context keywords.
- Guidance:
  - For high-security applications, consider lowering the threshold slightly (e.g., 3.3–3.4) to catch borderline cases, but monitor false positives.
  - For codebases with many randomized identifiers (e.g., UUIDs, hashes), raise the threshold moderately (e.g., 3.7–4.0) and rely on context checks.
  - Use aggressive mode in environments where missing secrets is unacceptable, accepting higher false positives.

**Section sources**
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)
- [sanitize-code.js:820-840](file://sanitize-code.js#L820-L840)
- [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)

## Dependency Analysis
Entropy detection depends on:
- Configuration constants for thresholds and limits.
- Heuristic filters to reduce false positives.
- Contextual keyword matching to strengthen confidence.

```mermaid
graph TB
CFG["CONFIG.minEntropy<br/>minSecretLength<br/>maxSecretLength"] --> HEUR["isHighEntropy()"]
HEUR --> ENT["calculateEntropy()"]
HEUR --> CTX["hasSecretContext()"]
HEUR --> THRESH["Threshold Comparison"]
THRESH --> FIND["Finding (MEDIUM, LOW)"]
```

**Diagram sources**
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)
- [sanitize-code.js:846-860](file://sanitize-code.js#L846-L860)

**Section sources**
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)
- [sanitize-code.js:846-860](file://sanitize-code.js#L846-L860)

## Performance Considerations
- Entropy computation is linear in string length; the sanitizer caps string lengths to prevent scanning extremely large blobs.
- Heuristics prune candidates early, reducing unnecessary computations.
- Aggressive mode adds a regex scan for quoted strings and a stricter threshold, increasing CPU usage but improving recall.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- False positives on randomized identifiers:
  - Reduce sensitivity by raising minEntropy slightly or disabling aggressive mode.
  - Rely on context checks; ensure the string appears near a secret-related keyword.
- Missed secrets:
  - Enable aggressive mode to scan more strings with higher thresholds.
  - Lower minEntropy cautiously and monitor false positives.
- Performance concerns:
  - Limit file sizes and line counts via configuration.
  - Avoid processing extremely large files that may contain long strings.

**Section sources**
- [sanitize-code.js:297-308](file://sanitize-code.js#L297-L308)
- [sanitize-code.js:820-840](file://sanitize-code.js#L820-L840)
- [sanitize-code.js:1134-1173](file://sanitize-code.js#L1134-L1173)

## Conclusion
Entropy analysis provides a robust, data-driven approach to identifying high-randomness strings that often represent secrets. By combining Shannon entropy with length and diversity heuristics—and optionally leveraging aggressive mode—the sanitizer balances sensitivity and specificity. Proper tuning of thresholds and reliance on contextual signals help tailor detection to diverse project types and security requirements.