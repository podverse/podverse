import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  MEDIA_JUMP_BACK_SECONDS,
  MEDIA_JUMP_FORWARD_SECONDS,
} from '@podverse/helpers/timeConstants';

const engineSourcePath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../ios/PodverseAudioEngine.swift'
);

const source = readFileSync(engineSourcePath, 'utf8');

function between(startMarker: string, endMarker: string): string {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe('iOS lock-screen skip intervals', () => {
  it('keeps the lock-screen jumps equal to the in-player jumps', () => {
    const back = source.match(/^\s*private static let skipBackwardSeconds: Double = ([0-9.]+)$/m);
    const forward = source.match(/^\s*private static let skipForwardSeconds: Double = ([0-9.]+)$/m);
    expect(back).not.toBeNull();
    expect(forward).not.toBeNull();
    expect(Number(back?.[1])).toBe(MEDIA_JUMP_BACK_SECONDS);
    expect(Number(forward?.[1])).toBe(MEDIA_JUMP_FORWARD_SECONDS);
  });

  it('adds a target only for the pair the lock screen should show', () => {
    const registration = between(
      'private func registerRemoteCommands()',
      'private func applyRemoteCommandAvailability()'
    );
    expect(registration).not.toContain('nextTrackCommand.addTarget');
    expect(registration).not.toContain('skipForwardCommand.addTarget');

    const availability = between(
      'private func applyRemoteCommandAvailability()',
      'private func handleRemoteTrackCommand'
    );
    const removed = availability.indexOf('removeTarget(nil)');
    const added = availability.indexOf('.addTarget');
    expect(removed).toBeGreaterThanOrEqual(0);
    expect(added).toBeGreaterThan(removed);
  });
});
