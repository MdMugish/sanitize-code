# Changelog

All notable changes to this project will be documented in this file.

## [3.4.0]

- Added code preview column in the findings table
- Fixed word boundary matching for short keywords
- Improved compact table format

## [3.3.0]

- Removed generic alphanumeric patterns to reduce false positives
- Context-aware matching now checks nearby lines only (±5 lines)

## [3.2.0]

- Fixed context matching scope (now ±5 lines instead of entire file)
- JSON files are now skipped and listed for manual review

## [3.1.0]

- Added real-time progress logging
- Added per-file timeout protection (default: 5 seconds)
- Added `--verbose` mode
