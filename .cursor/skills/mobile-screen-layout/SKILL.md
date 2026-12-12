---
name: mobile-screen-layout
description: Use when editing a Podverse mobile screen, HeaderBar, list row, search field, or page gutter. Screens share one HeaderBar and one page-body gutter.
---

# Mobile screen layout

Tab roots and stack screens share one top chrome and one page-body gutter. Do not invent a
per-screen inset under the title bar. Use `HeaderBar` for the slot under the status bar.

The section rules (chrome, search, chips, hub menus, settings cards, list rows, empty lists,
podcast detail, login gates, and modals) are in [reference.md](reference.md).
