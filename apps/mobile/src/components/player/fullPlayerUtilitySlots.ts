export type FullPlayerUtilityMode = 'local' | 'remote' | 'remoteLive';

export type FullPlayerUtilitySlot =
  'sleep' | 'source' | 'speed' | 'shuffle' | 'repeat' | 'device' | 'more';

/**
 * Local order is sleep, source when the item has more than one labeled enclosure, then speed
 * (shuffle and repeat for music), then the device button when the switch is visible, then More.
 * A remote row keeps speed and the device button. A remote livestream keeps the device button.
 * Source stays off those remote rows.
 */
export function resolveFullPlayerUtilitySlots(input: {
  mode: FullPlayerUtilityMode;
  isMusicNowPlaying: boolean;
  showSource: boolean;
  showDevice: boolean;
}): FullPlayerUtilitySlot[] {
  if (input.mode === 'remoteLive') {
    return input.showDevice ? ['device'] : [];
  }

  if (input.mode === 'remote') {
    return input.showDevice ? ['speed', 'device'] : ['speed'];
  }

  const slots: FullPlayerUtilitySlot[] = ['sleep'];
  if (input.showSource) {
    slots.push('source');
  }
  if (input.isMusicNowPlaying) {
    slots.push('shuffle', 'repeat');
  } else {
    slots.push('speed');
  }
  if (input.showDevice) {
    slots.push('device');
  }
  slots.push('more');
  return slots;
}
