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
  '../android/src/main/java/expo/modules/podversemediaengine/PodverseAudioEngine.kt'
);

describe('Android lock-screen skip intervals', () => {
  it('keeps the notification jumps equal to the in-player jumps', () => {
    const source = readFileSync(engineSourcePath, 'utf8');
    const back = source.match(/^\s*private const val SEEK_BACK_INCREMENT_MS = ([0-9_]+)L$/m);
    const forward = source.match(/^\s*private const val SEEK_FORWARD_INCREMENT_MS = ([0-9_]+)L$/m);
    expect(back).not.toBeNull();
    expect(forward).not.toBeNull();
    expect(Number(back?.[1]?.replaceAll('_', '')) / 1000).toBe(MEDIA_JUMP_BACK_SECONDS);
    expect(Number(forward?.[1]?.replaceAll('_', '')) / 1000).toBe(MEDIA_JUMP_FORWARD_SECONDS);
  });
});
