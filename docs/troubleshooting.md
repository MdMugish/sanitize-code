# Troubleshooting

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [package.json](file://package.json)
- [sanitize-code.js](file://sanitize-code.js)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Common Issues and Solutions](#common-issues-and-solutions)
3. [Diagnostic Approaches](#diagnostic-approaches)
4. [Debugging Techniques](#debugging-techniques)
5. [Performance Optimization](#performance-optimization)
6. [Platform-Specific Issues](#platform-specific-issues)
7. [Integration with Development Environments](#integration-with-development-environments)
8. [Error Messages and Resolution Procedures](#error-messages-and-resolution-procedures)
9. [Edge Cases and Unusual File Formats](#edge-cases-and-unusual-file-formats)
10. [Best Practices](#best-practices)
11. [Conclusion](#conclusion)

## Introduction

The Universal Code Sanitizer is an intelligent secret detection and sanitization tool designed to automatically scan codebases for hardcoded secrets, API keys, passwords, and sensitive credentials. This comprehensive troubleshooting guide addresses common issues developers encounter when using the sanitizer, providing systematic diagnostic approaches and effective resolution strategies.

## Common Issues and Solutions

### Performance Issues on Large Projects

**Symptoms:**
- Long processing times exceeding several minutes
- Memory exhaustion during scanning
- Tool appears frozen or unresponsive
- High CPU utilization for extended periods

**Root Causes:**
- Large codebases with millions of files
- Extremely large individual files (>5MB)
- Excessive binary files mixed with source code
- Complex regex patterns causing catastrophic backtracking
- Insufficient system resources

**Resolution Strategies:**
1. **Increase timeout settings**: Use `--timeout=N` to allow more time per file
2. **Selective processing**: Use `--include-all` only when necessary
3. **Optimize file filters**: Exclude unnecessary directories and files
4. **Monitor resource usage**: Check memory and CPU consumption during processing

**Section sources**
- [sanitize-code.js:291-308](file://sanitize-code.js#L291-L308)
- [sanitize-code.js:1473-1490](file://sanitize-code.js#L1473-L1490)

### False Positive Detection

**Symptoms:**
- Non-secret strings incorrectly identified as secrets
- Variable names containing common words flagged
- Legitimate configuration values marked as sensitive
- Overly aggressive entropy detection

**Root Causes:**
- Generic patterns matching legitimate code identifiers
- Insufficient context validation
- Over-reliance on entropy analysis
- Pattern matching without proper boundary checking

**Resolution Strategies:**
1. **Use interactive mode**: Review findings before replacement
2. **Disable aggressive mode**: Remove `--aggressive` flag
3. **Customize patterns**: Modify KNOWN_PATTERNS array
4. **Context validation**: Ensure patterns include contextual keywords

**Section sources**
- [sanitize-code.js:346-350](file://sanitize-code.js#L346-L350)
- [sanitize-code.js:1088-1105](file://sanitize-code.js#L1088-L1105)

### Timeout Errors

**Symptoms:**
- Files being skipped due to processing time limits
- "File took Xms to process" warnings
- Partial scanning completion
- Inconsistent processing results

**Root Causes:**
- Files exceeding maximum processing time (default 5 seconds)
- Complex regex patterns causing performance issues
- Large files with extensive content
- System resource limitations

**Resolution Strategies:**
1. **Adjust timeout values**: Increase with `--timeout=N` parameter
2. **Optimize regex patterns**: Simplify complex patterns
3. **Process files incrementally**: Handle large projects in batches
4. **Monitor system resources**: Ensure adequate CPU and memory

**Section sources**
- [sanitize-code.js:294-295](file://sanitize-code.js#L294-L295)
- [sanitize-code.js:1735-1737](file://sanitize-code.js#L1735-L1737)

### Permission-Related File Access Problems

**Symptoms:**
- "Permission denied" errors during file reading
- Access denied messages for specific directories
- Incomplete file scanning
- Security-related warnings

**Root Causes:**
- Insufficient file system permissions
- Protected system directories
- Network drives with restricted access
- Antivirus or security software blocking access

**Resolution Strategies:**
1. **Run with elevated privileges**: Use sudo or admin rights
2. **Check file permissions**: Verify read access to target directories
3. **Exclude problematic directories**: Use `--include-all` selectively
4. **Antivirus exclusions**: Add project directories to antivirus exceptions

**Section sources**
- [sanitize-code.js:1687-1698](file://sanitize-code.js#L1687-L1698)
- [sanitize-code.js:1013-1022](file://sanitize-code.js#L1013-L1022)

## Diagnostic Approaches

### Systematic Problem Identification

**Step 1: Environment Assessment**
- Verify Node.js version compatibility (>=14.0.0)
- Check available disk space for log files
- Confirm sufficient RAM for large project processing
- Validate network connectivity for external services

**Step 2: Project Analysis**
- Identify project size and complexity
- Determine file types and counts
- Check for binary files mixed with source code
- Assess directory structure and nesting depth

**Step 3: Tool Configuration Review**
- Examine current command-line parameters
- Validate configuration settings
- Check for conflicting options
- Review environment variables

**Section sources**
- [package.json:34-36](file://package.json#L34-L36)
- [sanitize-code.js:1470-1487](file://sanitize-code.js#L1470-L1487)

### Performance Profiling

**Monitoring Metrics:**
- Processing time per file category
- Memory usage trends
- CPU utilization patterns
- File skip rates
- Error frequency

**Diagnostic Tools:**
- Built-in verbose logging (`--verbose`)
- System monitoring utilities
- Node.js performance profiling
- File system analysis tools

**Section sources**
- [sanitize-code.js:81-93](file://sanitize-code.js#L81-L93)
- [sanitize-code.js:1638-1639](file://sanitize-code.js#L1638-L1639)

## Debugging Techniques

### Verbose Logging Configuration

**Enabling Detailed Logging:**
- Use `--verbose` or `-v` flag for comprehensive output
- Monitor real-time processing progress
- Track file skip reasons and patterns
- Observe pattern matching behavior

**Log Analysis:**
- Review log file location and content
- Identify processing bottlenecks
- Track error patterns and frequencies
- Monitor timeout occurrences

**Section sources**
- [sanitize-code.js:89-152](file://sanitize-code.js#L89-L152)
- [sanitize-code.js:1604-1618](file://sanitize-code.js#L1604-L1618)

### Dry-Run Mode Testing

**Purpose:**
- Preview potential changes without modifications
- Validate detection accuracy
- Test configuration settings
- Verify pattern effectiveness

**Usage:**
- Run with `--dry-run` flag
- Review proposed replacements
- Compare with actual findings
- Adjust parameters based on results

**Section sources**
- [sanitize-code.js:1843-1851](file://sanitize-code.js#L1843-L1851)
- [sanitize-code.js:254-255](file://sanitize-code.js#L254-L255)

### Interactive Mode Investigation

**Finding Review Process:**
- Use `preview N` to examine specific findings
- Review code context for each detection
- Validate severity classification
- Check confidence levels and patterns

**Selective Processing:**
- Test `ignore` commands for problematic detections
- Use `replace` with specific indices
- Validate replacement accuracy
- Confirm environment variable generation

**Section sources**
- [sanitize-code.js:1890-1924](file://sanitize-code.js#L1890-L1924)
- [sanitize-code.js:1932-1958](file://sanitize-code.js#L1932-L1958)

## Performance Optimization

### Selective Processing Strategies

**File Filtering:**
- Exclude unnecessary directories: `node_modules`, `.git`, `dist`
- Skip binary files automatically detected
- Process only relevant file extensions
- Focus on specific project areas

**Configuration Tuning:**
- Adjust `maxFileSize` for large projects
- Modify `maxLines` for extremely large files
- Set appropriate `fileTimeoutMs` values
- Optimize `minEntropy` thresholds

**Section sources**
- [sanitize-code.js:190-308](file://sanitize-code.js#L190-L308)
- [sanitize-code.js:936-959](file://sanitize-code.js#L936-L959)

### Timeout Adjustment Guidelines

**Optimal Values:**
- Small projects (<1000 files): Default 5 seconds
- Medium projects (1000-10000 files): 10-15 seconds
- Large projects (>10000 files): 30+ seconds
- Very large projects (>100000 files): 60+ seconds

**Implementation:**
- Use `--timeout=N` where N is seconds
- Monitor processing time trends
- Adjust based on project characteristics
- Consider system capabilities

**Section sources**
- [sanitize-code.js:1473-1490](file://sanitize-code.js#L1473-L1490)
- [sanitize-code.js:294-295](file://sanitize-code.js#L294-L295)

### Memory Management

**Resource Optimization:**
- Process files incrementally rather than loading all at once
- Monitor memory usage during processing
- Use streaming for very large files
- Clear caches between major operations

**System Requirements:**
- Minimum 4GB RAM for medium projects
- Recommended 8GB+ for large projects
- Adequate disk space for log files
- Sufficient CPU cores for parallel processing

**Section sources**
- [sanitize-code.js:1725-1750](file://sanitize-code.js#L1725-L1750)
- [sanitize-code.js:801-840](file://sanitize-code.js#L801-L840)

## Platform-Specific Issues

### Windows Environment Challenges

**Common Problems:**
- Path separator differences causing file access issues
- Case sensitivity variations affecting pattern matching
- Antivirus software blocking file operations
- Permission restrictions on system directories

**Solutions:**
- Use forward slashes in file paths
- Run PowerShell as administrator
- Configure antivirus exclusions
- Check Windows Defender settings

**Section sources**
- [sanitize-code.js:970-1025](file://sanitize-code.js#L970-L1025)
- [sanitize-code.js:1592-1601](file://sanitize-code.js#L1592-L1601)

### macOS Environment Considerations

**Unique Challenges:**
- Hidden files and directories requiring special handling
- Case-insensitive file system affecting pattern matching
- Security restrictions on certain directories
- Homebrew and system path conflicts

**Resolutions:**
- Use `--include-all` for hidden files
- Verify case sensitivity settings
- Check Gatekeeper restrictions
- Validate PATH environment variables

**Section sources**
- [sanitize-code.js:911-913](file://sanitize-code.js#L911-L913)
- [sanitize-code.js:1604-1618](file://sanitize-code.js#L1604-L1618)

### Linux Distribution Variations

**Distribution-Specific Issues:**
- Different default shell behaviors
- Security frameworks (SELinux, AppArmor) restrictions
- Package manager differences affecting installation
- File system permissions and ownership

**Addressing Issues:**
- Use bash shell explicitly
- Configure security framework policies
- Install dependencies via package manager
- Set appropriate file permissions

**Section sources**
- [package.json:34-36](file://package.json#L34-L36)
- [sanitize-code.js:1687-1698](file://sanitize-code.js#L1687-L1698)

## Integration with Development Environments

### IDE Integration Challenges

**Common Integration Issues:**
- IDE terminal limitations affecting output
- File watching interfering with processing
- Plugin conflicts with security scanning
- Workspace configuration differences

**Solutions:**
- Use external terminal for processing
- Temporarily disable file watchers
- Configure plugin exclusions
- Standardize workspace settings

**Section sources**
- [sanitize-code.js:1355-1372](file://sanitize-code.js#L1355-L1372)
- [sanitize-code.js:1858-1871](file://sanitize-code.js#L1858-L1871)

### CI/CD Pipeline Integration

**Pipeline-Specific Problems:**
- Timeouts in automated environments
- Permission restrictions in containerized builds
- Output capture and artifact management
- Caching and incremental processing

**CI/CD Solutions:**
- Configure appropriate timeout values
- Set up proper container permissions
- Implement artifact upload for reports
- Use caching for improved performance

**Section sources**
- [sanitize-code.js:1473-1490](file://sanitize-code.js#L1473-L1490)
- [sanitize-code.js:2037-2078](file://sanitize-code.js#L2037-L2078)

### Version Control Integration

**Git Integration Issues:**
- Large repository size causing timeouts
- Binary file detection affecting performance
- Merge conflicts with sanitized files
- Commit hooks interfering with processing

**Resolution Strategies:**
- Process only staged changes when possible
- Configure .gitignore for temporary files
- Use shallow clones for large repositories
- Temporarily disable problematic hooks

**Section sources**
- [sanitize-code.js:190-204](file://sanitize-code.js#L190-L204)
- [sanitize-code.js:1620-1635](file://sanitize-code.js#L1620-L1635)

## Error Messages and Resolution Procedures

### Common Error Categories

**File Access Errors:**
- "Project path does not exist"
- "Project path is not a directory"
- "Permission denied"
- "Cannot read directory"

**Resolution Steps:**
1. Verify project path correctness
2. Check directory existence and accessibility
3. Confirm read permissions for all files
4. Validate path separators for the platform

**Section sources**
- [sanitize-code.js:1593-1601](file://sanitize-code.js#L1593-L1601)
- [sanitize-code.js:1019-1022](file://sanitize-code.js#L1019-L1022)

**Processing Errors:**
- "Error reading [file]: [reason]"
- "Error detecting secrets in [file]: [reason]"
- "Unexpected error processing [file]: [reason]"

**Resolution Procedures:**
1. Check file encoding and format
2. Verify file integrity and completeness
3. Review system resource availability
4. Retry with increased timeout settings

**Section sources**
- [sanitize-code.js:1687-1698](file://sanitize-code.js#L1687-L1698)
- [sanitize-code.js:1740-1750](file://sanitize-code.js#L1740-L1750)

**Pattern Matching Errors:**
- "Pattern [name] failed: [reason]"
- "Context detection failed: [reason]"
- "Entropy detection failed: [reason]"

**Troubleshooting Approach:**
1. Identify problematic pattern causing failure
2. Check pattern syntax and complexity
3. Validate pattern against sample data
4. Consider simplifying or removing problematic patterns

**Section sources**
- [sanitize-code.js:2181-2184](file://sanitize-code.js#L2181-L2184)
- [sanitize-code.js:2250-2252](file://sanitize-code.js#L2250-L2252)

## Edge Cases and Unusual File Formats

### Extremely Large Files

**Problem Definition:**
- Files larger than 5MB threshold
- Excessive line counts (>50,000 lines)
- Binary content detection issues
- Memory constraints during processing

**Handling Strategies:**
1. Use `--include-all` to process large files
2. Increase timeout values appropriately
3. Consider file splitting or exclusion
4. Monitor memory usage closely

**Section sources**
- [sanitize-code.js:999-1003](file://sanitize-code.js#L999-L1003)
- [sanitize-code.js:1713-1721](file://sanitize-code.js#L1713-L1721)

### Binary and Mixed Content Files

**Detection Mechanisms:**
- Null byte detection for binary files
- Extension-based filtering
- Content analysis for mixed formats
- Automatic skip for problematic files

**Processing Approaches:**
1. Exclude binary files from processing
2. Use specialized tools for binary content
3. Focus on text portions of mixed files
4. Consider manual review for edge cases

**Section sources**
- [sanitize-code.js:1701-1709](file://sanitize-code.js#L1701-L1709)
- [sanitize-code.js:943-944](file://sanitize-code.js#L943-L944)

### Encrypted and Protected Files

**Security Considerations:**
- Encrypted file detection and handling
- Protected system file access
- Certificate and key file protection
- Sensitive data preservation

**Safe Processing Methods:**
1. Flag sensitive files for manual review
2. Avoid automatic processing of protected files
3. Implement secure handling procedures
4. Maintain audit trails for all actions

**Section sources**
- [sanitize-code.js:961-968](file://sanitize-code.js#L961-L968)
- [sanitize-code.js:1791-1795](file://sanitize-code.js#L1791-L1795)

## Best Practices

### Pre-Processing Preparation

**Code Safety Measures:**
- Commit all changes to version control before running
- Create backup copies of important files
- Test on small subset before full processing
- Document current state for comparison

**Environment Setup:**
- Ensure adequate system resources
- Configure antivirus exclusions
- Set up proper logging and monitoring
- Prepare for potential false positives

**Section sources**
- [README.md:396-401](file://README.md#L396-L401)
- [sanitize-code.js:1604-1618](file://sanitize-code.js#L1604-L1618)

### Post-Processing Validation

**Quality Assurance:**
- Verify all replacements were applied correctly
- Test application functionality after sanitization
- Check for missing environment variables
- Validate configuration file updates

**Documentation:**
- Review sanitization reports and logs
- Document changes made to codebase
- Update deployment configurations
- Communicate changes to team members

**Section sources**
- [sanitize-code.js:2037-2078](file://sanitize-code.js#L2037-L2078)
- [sanitize-code.js:2080-2112](file://sanitize-code.js#L2080-L2112)

## Conclusion

The Universal Code Sanitizer provides robust secret detection and sanitization capabilities, but successful deployment requires understanding of common issues and their resolutions. By implementing the diagnostic approaches, debugging techniques, and optimization strategies outlined in this guide, developers can effectively troubleshoot problems and maximize the tool's effectiveness.

Key success factors include proper configuration for project characteristics, systematic use of verbose logging and dry-run modes, careful handling of edge cases, and adherence to best practices for code safety and validation. Regular monitoring and adjustment of timeout and processing parameters will ensure reliable operation across diverse development environments and project sizes.