import { rememberItemCanShowBoostAction } from './itemBoostActionChrome';
import { rememberChannelBoostActionFromDto } from './rememberChannelBoostAction';

type ItemBoostFlagSource = {
  can_show_boost_action?: boolean;
  channel?: {
    can_show_boost_action?: boolean;
    id_text?: string | null;
  } | null;
  id_text?: string | null;
};

const readIdText = (item: ItemBoostFlagSource): string | null => {
  if (typeof item.id_text !== 'string') {
    return null;
  }
  const idText = item.id_text.trim();
  return idText.length > 0 ? idText : null;
};

/** Records a list or detail payload's Boost flag in the synchronous item cache. */
export const rememberItemBoostActionFromDto = (item: ItemBoostFlagSource): boolean => {
  if (item.channel !== null && item.channel !== undefined) {
    rememberChannelBoostActionFromDto(item.channel);
  }
  const idText = readIdText(item);
  if (idText === null || typeof item.can_show_boost_action !== 'boolean') {
    return false;
  }
  rememberItemCanShowBoostAction(idText, item.can_show_boost_action);
  return true;
};

export const rememberItemsBoostActionFromDtos = (
  items: readonly ItemBoostFlagSource[]
): boolean => {
  let remembered = false;
  for (const item of items) {
    if (rememberItemBoostActionFromDto(item)) {
      remembered = true;
    }
  }
  return remembered;
};

export const rememberItemBoostActionFromUnknown = (value: unknown): boolean => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const idText = 'id_text' in value ? value.id_text : undefined;
  const flag = 'can_show_boost_action' in value ? value.can_show_boost_action : undefined;
  const channel = 'channel' in value ? value.channel : undefined;
  const nestedChannel =
    channel !== null && typeof channel === 'object' && !Array.isArray(channel)
      ? {
          can_show_boost_action:
            'can_show_boost_action' in channel && typeof channel.can_show_boost_action === 'boolean'
              ? channel.can_show_boost_action
              : undefined,
          id_text:
            'id_text' in channel && typeof channel.id_text === 'string' ? channel.id_text : null,
        }
      : null;
  return rememberItemBoostActionFromDto({
    can_show_boost_action: typeof flag === 'boolean' ? flag : undefined,
    channel: nestedChannel,
    id_text: typeof idText === 'string' ? idText : null,
  });
};

export const rememberItemsBoostActionFromUnknown = (values: readonly unknown[]): boolean => {
  let remembered = false;
  for (const value of values) {
    if (rememberItemBoostActionFromUnknown(value)) {
      remembered = true;
    }
  }
  return remembered;
};
