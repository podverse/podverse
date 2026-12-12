---
name: shared-ui-i18n
description: Use when adding copy to @podverse/ui. The package takes strings as props and does not embed user-facing text.
---

# Shared UI does not embed copy

`@podverse/ui` does not import `next-intl` and does not hardcode user-facing text. The app passes
strings in as props.

The prop shape is in [reference.md](reference.md).
