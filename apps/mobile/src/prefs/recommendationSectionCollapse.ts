import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseCollapsedRecommendationSections } from '@podverse/helpers';

const STORAGE_KEY = 'recommendations.collapsedSections';

let memory: string[] | null = null;

/** Closed sections already read this session. Empty until the first read finishes. */
export function readCollapsedRecommendationSectionsMemory(): string[] {
  return memory ?? [];
}

/**
 * Closed recommendation sections on this device.
 * Stays on the phone across sign-out. A missing store means every section is open.
 */
export async function readCollapsedRecommendationSections(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = raw === null ? [] : parseCollapsedRecommendationSections(JSON.parse(raw));
    memory = parsed;
    return parsed;
  } catch {
    memory = [];
    return [];
  }
}

export async function writeCollapsedRecommendationSections(keys: readonly string[]): Promise<void> {
  const next = parseCollapsedRecommendationSections(keys);
  memory = next;
  try {
    if (next.length === 0) {
      await AsyncStorage.removeItem(STORAGE_KEY);
      return;
    }
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // The in-memory list still matches what the screen is showing.
  }
}
