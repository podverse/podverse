**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 40 — Value for Value agreement columns

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan is not the NWC work, so it does not cite #770.

## Rows

R18: this prompt stays Cursor Grok 4.7 · extra high. It adds persisted columns and the API migration marker.

R31: leave `evaluateFeatureAccess` and the rest of the #787 surface alone. Do not look for #787. Do not edit `0001_app_schema.sql`.

R33: this plan does not change when #787 lands. The migration number is chosen after that work is on the branch.

R36: `account_settings` gains `value_for_value_accepted`, `value_for_value_agreement_version`, and `value_for_value_decided_at`. All three are nullable and have no default. Existing rows stay null, which the helper treats as undecided. There is no `value_for_value_opted_out_at` and no `allow_value_for_value` mirror. A No does not start a cooldown and does not delete rows.

## Runs after

41

The entity imports `VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH` from `@podverse/helpers`. Plan 41 adds that constant.

## Files

- `infra/k8s/base/ops/source/database/linear-migrations/app/NNNN_value_for_value_agreement.sql` (the number is chosen in this plan's Migration number section)
- `packages/orm/src/entities/account/accountSettings/accountSettings.ts`
- `packages/orm/src/services/account/account.ts`
- `apps/workers/src/commands/orm/v4Identity/seedAccountIdentity.ts`
- `infra/k8s/base/api/source/api.env`
- `infra/k8s/base/ops/kustomization.yaml`
- the baseline archives `make db_regen_linear_baseline` rewrites

Leave `0001_app_schema.sql` and the duplicate `0023_` files unchanged. Leave `MANAGEMENT_API_EXPECTED_MIGRATION_FILENAME` unchanged. `infra/k8s/base/api/deployment.yaml` already waits on `$API_EXPECTED_MIGRATION_FILENAME`. Leave that command as it is.

Leave `apps/workers/src/commands/dev/devSeedLocalUserContent.ts` unchanged. Do not record a Yes there.

## Tests

From the repo root, in the same turn as the SQL:

```bash
make db_regen_linear_baseline
make db_verify_linear_baseline
```

Do not hand-edit the baseline archives. No new unit test, API integration test, Playwright spec, or Maestro flow. The entity typecheck is part of the package build the implementer already runs.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Leave `release-notes/scratchpad/README.md` alone. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Value for Value agreement on the account

- Surfaces: api
- Change: Each account can record a Yes or No for the Value for Value agreement, including which version they answered and when. Existing accounts stay unanswered until they choose.
- Who notices: nobody until the agreement screens ship
- Operator steps: none
```

## Migration number

After this branch includes develop, and after #787 has landed, list the files in `infra/k8s/base/ops/source/database/linear-migrations/app/`. Take the greatest four-digit prefix. The two `0023_` files are one prefix. Add 1 and zero-pad to 4. The slug is `value_for_value_agreement.sql`.

This checkout's greatest prefix is `0028`. Do not write that next number into the filename until the list is taken at implementation. #787 may add prefixes before the rebase.

Set `API_EXPECTED_MIGRATION_FILENAME` in `infra/k8s/base/api/source/api.env` and the matching literal in `infra/k8s/base/ops/kustomization.yaml` to the new filename. Add that file to the `podverse-ops-app-linear-migrations` files list after the last app migration already listed.

## SQL

Greenfield `ALTER TABLE` only. No `IF NOT EXISTS`, no backfill, no default.

```sql
ALTER TABLE public.account_settings
  ADD COLUMN value_for_value_accepted boolean,
  ADD COLUMN value_for_value_agreement_version character varying(64),
  ADD COLUMN value_for_value_decided_at timestamp with time zone;

COMMENT ON COLUMN public.account_settings.value_for_value_accepted IS
  'True when the account accepted the Value for Value agreement. False when the account declined. Null when the account has not decided.';

COMMENT ON COLUMN public.account_settings.value_for_value_agreement_version IS
  'Date-shaped id stored with the last Yes or No. A newer server id makes a stored Yes stale.';

COMMENT ON COLUMN public.account_settings.value_for_value_decided_at IS
  'When the account last recorded a Yes or No.';
```

Comments describe the columns as they are. They do not name a plan number or an issue number.

The version column is `character varying(64)` in SQL. The entity uses `VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH` from `@podverse/helpers`, which is 64.

## Entity and new rows

In `accountSettings.ts`, import `VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH` beside `TASTE_PROFILE_AGREEMENT_VERSION_MAX_LENGTH`. Add these columns after `listen_stats_opted_out_at`:

```ts
@Column({ type: 'boolean', name: 'value_for_value_accepted', nullable: true })
value_for_value_accepted!: boolean | null;

@Column({
  type: 'varchar',
  length: VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH,
  name: 'value_for_value_agreement_version',
  nullable: true,
})
value_for_value_agreement_version!: string | null;

/** Recorded with the last Yes or No. A No does not start a cooldown. */
@Column({ type: 'timestamptz', name: 'value_for_value_decided_at', nullable: true })
value_for_value_decided_at!: Date | null;
```

In `ensureAccountSettings` in `packages/orm/src/services/account/account.ts`, set the three fields to `null` beside the `listen_stats_*` nulls inside the `alwaysCreate` block.

In `ensureSignupRows` in `seedAccountIdentity.ts`, set the same three fields to `null` in the `AccountSettings` `create()` call beside the `listen_stats_*` nulls. That seed does not write a Yes.
