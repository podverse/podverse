import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const moduleRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mobileRoot = resolve(moduleRoot, '../..');

const read = (relativePath: string): string =>
  readFileSync(resolve(moduleRoot, relativePath), 'utf8');

const iosHost = read('ios/PodverseVideoSurfaceHost.swift');
const iosEngine = read('ios/PodverseAudioEngine.swift');
const androidHost = read(
  'android/src/main/java/expo/modules/podversemediaengine/PodverseVideoSurfaceHost.kt'
);
const androidManifestPlugin = readFileSync(
  resolve(mobileRoot, 'plugins/withPodverseVideoPlayback.js'),
  'utf8'
);

describe('video picture-in-picture eligibility', () => {
  it('starts iOS PiP automatically from any presented playing video surface', () => {
    expect(iosEngine).toMatch(/func isPlaybackActive\(\) -> Bool/);
    expect(iosHost).not.toContain('fullscreenActive');
    expect(iosHost).toContain(
      'isVideoPresented() && PodverseAudioEngine.shared.isPlaybackActive()'
    );
    expect(iosHost).toContain(
      'canStartPictureInPictureAutomaticallyFromInline =\n      shouldAutoEnterPictureInPicture()'
    );
  });

  it('starts Android PiP from the presented video surface and fills the PiP window', () => {
    expect(androidHost).not.toContain('fullscreenActive');
    expect(androidHost).toContain('isVideoPresented() && PodverseAudioEngine.isPlaybackActive()');
    expect(androidHost).toContain('enterPictureInPictureOverlay(component)');
    expect(androidHost).toContain('exitPictureInPictureOverlay()');
    expect(androidManifestPlugin).toContain(
      "activity.$['android:supportsPictureInPicture'] = 'true'"
    );
  });
});
