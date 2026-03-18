# Contributing

Thank you for your interest in contributing to Universal Code Sanitizer!

For full development setup, code style guidelines, testing procedures, and how to add new detection patterns, see **[docs/contributing.md](docs/contributing.md)**.

## Quick steps

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-change`
3. Make your changes and test them
4. Submit a pull request with a clear description

## Adding a detection pattern

Add an entry to the `KNOWN_PATTERNS` array in `sanitize-code.js`:

```javascript
{
  name: 'Service Name Secret',
  pattern: /\b(prefix_[a-z0-9]{32})\b/g,
  severity: 'CRITICAL',  // CRITICAL | HIGH | MEDIUM | LOW
  env: 'SERVICE_SECRET_KEY'
}
```

## Reporting issues

Please open an issue with:
- The command you ran
- The output or error message
- Your Node.js version (`node --version`)
