# Release and privacy guidance

LicenseGuard is an independent community project distributed under the [MIT License](LICENSE). The repository intentionally retains `private: true` in npm metadata to prevent accidental publication to the npm registry; it does not set GitHub repository visibility.

Use only independently shareable source, synthetic fixtures and public product identifiers in the repository, issues, pull requests and release notes. Never publish real alert email, audit exports, tenant identifiers, credentials, private customer information or production workbooks. Review revisions and Git history for sensitive information before publishing.

The community preview packages the original processor. Its synthetic CI checks do not certify Microsoft 365 tenant behavior. Complete the [tenant acceptance checklist](docs/validation.md) before operational reliance. LicenseGuard is not a Microsoft product or endorsement.
