# 07 (future): Org constants, `@podverse/org-constants`

Read `00-INDEX.md` first. This is a future plan. When you are given it, write a detailed plan in
its place, then stop for the operator. Do not implement.

## Start when

Two or more repos need the same org-wide value and are keeping their own copies.

## Belongs here

Values that are true for the whole organization and not for one product:

- Organization name and links (site, source, contact).
- Locale codes the org supports, if both products agree on one list.
- Theme ids already live in `@podverse/org-tokens`. Do not duplicate them.

## Does not belong here

Product and domain constants stay in `@podverse/helpers` and `@metaboost/helpers`: routes,
limits, tiers, media types, pagination sizes, auth messages.

## What the detailed plan covers

1. Inventory: values duplicated between `PV_ROOT/podverse/packages/helpers/src/lib/constants/`
   and `PV_ROOT/metaboost/packages/helpers/src/`, and whether each is truly org-wide.
2. Package in `org-shared/packages/constants`, published like `@podverse/org-tokens`.
3. One adoption plan per repo. Each one follows **Clean branches** in `00-INDEX.md`: a new
   worktree from `origin/develop`, and a pull request into `develop`. It does not edit the
   primary checkout.
