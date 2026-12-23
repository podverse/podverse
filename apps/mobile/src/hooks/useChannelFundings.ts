import { useEffect, useState } from 'react';

import type { DTOChannel, DTOChannelFunding } from '@podverse/helpers/dto';

import { requestWithoutMobileAuth } from '../auth';

type ResolvedChannelFundings = {
  channelLookup: string;
  fundings: readonly DTOChannelFunding[];
};

/**
 * Funding links for a channel whose playback or stored payload may not include
 * `channel_fundings`. A full channel DTO is returned as-is; a slim one fetches the public
 * channel read once. Failures leave the links empty.
 */
export const useChannelFundings = (channel: DTOChannel | null): readonly DTOChannelFunding[] => {
  const known = channel?.channel_fundings;
  const hasKnownFundings = Array.isArray(known);
  const idText = channel?.id_text?.trim() ?? '';
  const channelLookup =
    idText.length > 0 ? idText : channel !== null && channel.id > 0 ? String(channel.id) : '';
  const [resolved, setResolved] = useState<ResolvedChannelFundings | null>(null);

  useEffect(() => {
    if (hasKnownFundings || channelLookup.length === 0) {
      return;
    }

    let cancelled = false;
    void requestWithoutMobileAuth(async (api) => api.reqChannelGetByIdOrIdText(channelLookup))
      .then((fresh) => {
        if (cancelled) {
          return;
        }
        setResolved({ channelLookup, fundings: fresh.channel_fundings ?? [] });
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setResolved({ channelLookup, fundings: [] });
      });

    return () => {
      cancelled = true;
    };
  }, [channelLookup, hasKnownFundings]);

  if (hasKnownFundings) {
    return known ?? [];
  }
  if (resolved !== null && resolved.channelLookup === channelLookup) {
    return resolved.fundings;
  }
  return [];
};
