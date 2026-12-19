import { rememberChannelCanShowBoostAction as rememberChannelCanShowBoostActionMemory } from './channelActionChrome';

type ChannelBoostFlagSource = {
  can_show_boost_action?: boolean;
  id_text?: string | null;
};

const readIdText = (channel: ChannelBoostFlagSource): string | null => {
  if (typeof channel.id_text !== 'string') {
    return null;
  }
  const idText = channel.id_text.trim();
  return idText.length > 0 ? idText : null;
};

/** Records a list or detail payload's Boost flag in the synchronous chrome cache. */
export const rememberChannelBoostActionFromDto = (channel: ChannelBoostFlagSource): boolean => {
  const idText = readIdText(channel);
  if (idText === null || typeof channel.can_show_boost_action !== 'boolean') {
    return false;
  }
  rememberChannelCanShowBoostActionMemory(idText, channel.can_show_boost_action);
  return true;
};

export const rememberChannelsBoostActionFromDtos = (
  channels: readonly ChannelBoostFlagSource[]
): boolean => {
  let remembered = false;
  for (const channel of channels) {
    if (rememberChannelBoostActionFromDto(channel)) {
      remembered = true;
    }
  }
  return remembered;
};

export const rememberChannelBoostActionFromUnknown = (value: unknown): boolean => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const idText = 'id_text' in value ? value.id_text : undefined;
  const flag = 'can_show_boost_action' in value ? value.can_show_boost_action : undefined;
  return rememberChannelBoostActionFromDto({
    can_show_boost_action: typeof flag === 'boolean' ? flag : undefined,
    id_text: typeof idText === 'string' ? idText : null,
  });
};

export const rememberChannelsBoostActionFromUnknown = (values: readonly unknown[]): boolean => {
  let remembered = false;
  for (const value of values) {
    if (rememberChannelBoostActionFromUnknown(value)) {
      remembered = true;
    }
  }
  return remembered;
};
