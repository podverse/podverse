---
name: i18n-user-facing-strings
description: Use when adding text a person sees or hears in Podverse web, management-web, or mobile. The string comes from the catalog, not a hardcoded literal.
---

# User-facing strings use the catalog

A string a person sees or hears comes from the i18n catalog. Web and management-web use
`useTranslations()`. Mobile uses `useTranslation()`. Do not hardcode the sentence in the
component.

Catalog layers and the exemptions are in [reference.md](reference.md).
