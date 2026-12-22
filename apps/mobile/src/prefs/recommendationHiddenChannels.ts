import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'recommendations.hiddenChannelIdTexts';

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const texts: string[] = [];
  for (const item of value) {
    if (typeof item === 'string') {
      texts.push(item);
    }
  }
  return texts;
}

/** Channel id texts this device hid from Recommendations while signed out. */
export async function readHiddenRecommendationChannels(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    return stringList(parsed);
  } catch {
    return [];
  }
}

export async function hideRecommendationChannel(idText: string): Promise<void> {
  const current = await readHiddenRecommendationChannels();
  if (current.includes(idText)) {
    return;
  }
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...current, idText]));
}
