import { NWC_APPROVAL_TIMEOUT_MS } from '@podverse/v4v-btc-ln';

/** Whole minutes shown in the Alby Hub setup instructions. */
export const NWC_APPROVAL_TIMEOUT_MINUTES = Math.ceil(NWC_APPROVAL_TIMEOUT_MS / 60_000);

/**
 * Time left on the current NWC approval window in milliseconds, clamped to the window. A clock
 * behind the stored start reads as the full window rather than a negative elapsed time.
 */
export function nwcApprovalRemainingMs(
  startedAtMs: number,
  nowMs: number,
  timeoutMs: number = NWC_APPROVAL_TIMEOUT_MS
): number {
  if (
    !Number.isFinite(startedAtMs) ||
    !Number.isFinite(nowMs) ||
    !Number.isFinite(timeoutMs) ||
    timeoutMs <= 0
  ) {
    return 0;
  }
  const remaining = startedAtMs + timeoutMs - nowMs;
  if (!Number.isFinite(remaining) || remaining <= 0) {
    return 0;
  }
  return Math.min(timeoutMs, remaining);
}

/** Formats a remaining approval time as `m:ss`, rounding the partial final second up. */
export function formatNwcApprovalCountdown(remainingMs: number): string {
  const totalSeconds =
    Number.isFinite(remainingMs) && remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
