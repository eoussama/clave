# Security Policy

## Supported Versions

Only the latest release receives security fixes.

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public issues, discussions, or pull requests.

Instead, report them privately through GitHub:

1. Go to the [Security Advisories](https://github.com/eoussama/clave/security/advisories/new) page of this repository.

2. Fill out the form with as much detail as possible, including a clear description of the vulnerability, its potential impact, and any steps to reproduce it.

If you cannot use GitHub's private reporting, email hi@ouss.es instead.

You can expect an initial response within a few days. Please give us reasonable time to address the issue before disclosing it publicly.

## Scope

Clave keeps clips in the browser's extension storage and has no servers of its own, so reports about it are most useful when they concern:

- Content from a clip, a backup file or a page's selected text being run as code, or shown as HTML.
- Sensitive clips being shown, copied or exported without the PIN.
- Anything Clave sends off the device. It never should.

The PIN is a privacy screen, not encryption: someone with access to the browser's storage can read every clip. That is documented in the [privacy policy](PRIVACY.md) and not a vulnerability in itself.
