# Security Policy

## Supported Versions

We currently only support the live version of the website.

| Version | Supported          |
| ------- | ------------------ |
| Live Site | :white_check_mark: |
| Older Versions | :x:                |

## Reporting a Vulnerability

Please report security vulnerabilities to **info@bundoorascouts.org**.

We will acknowledge receipt of your report within 5 working days and keep you updated on the progress of a fix.

## Image privacy

Before committing, export photos without EXIF, including GPS and camera details. Apply any orientation correction to the pixels first. Check the exported image visually. Keep originals outside the repository. A failed Actions run stops deployment but cannot remove a file from Git history.

Run these commands from the repository root to check tracked and new, non-ignored images.

```powershell
python -m pip install --only-binary=:all: Pillow==12.3.0
python scripts/check_image_metadata.py
```

The check prints filenames without metadata values. Re-export unsupported images as JPEG, PNG or WebP. The workflow checks pull requests to master and checks the built site again before upload. To enforce this before merge, require "Check images for EXIF" in the master branch ruleset.

## Website enquiries

When reviewing the Formspree account, confirm the recipient list, who can read submissions, MFA, deletion schedule and server-side spam filtering. Verify the configured reCAPTCHA integration with test data before relying on it. Keep credentials and enquiry contents out of Git and workflow logs.

## GitHub Pages

The default layout uses a limited HTML Content Security Policy for base URLs, object embeds and form destinations. Review form-action when changing providers. HSTS, frame-ancestors and X-Content-Type-Options require HTTP response header control. Keep Enforce HTTPS enabled in Pages settings.
