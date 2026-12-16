'use client';

import { useTranslations } from 'next-intl';

import type { DTOChannel, DTOItem } from '@podverse/helpers';

import { BoostFormBase } from './BoostFormBase';
import { useBoostSelection } from './hooks/useBoostSelection';

type BoostFormProps = {
  channel: DTOChannel;
  item: DTOItem | null;
  className?: string;
};

export const BoostForm: React.FC<BoostFormProps> = ({ channel, item }) => {
  const t = useTranslations();
  const {
    buttonTabs,
    channelRecipients,
    itemRecipients,
    metaBoost,
    recipientTypes,
    selectedChannelValue,
    selectedItemValue,
    selectedKey,
    selectedValueKey,
  } = useBoostSelection({ channel, item, t });

  return (
    <BoostFormBase
      boostPaymentScope="creator_only"
      buttonTabs={buttonTabs}
      channel={channel}
      channelRecipients={channelRecipients}
      item={item}
      itemRecipients={itemRecipients}
      metaBoost={metaBoost}
      recipientTypes={recipientTypes}
      selectedChannelValue={selectedChannelValue}
      selectedItemValue={selectedItemValue}
      selectedKey={selectedKey}
      selectedValueKey={selectedValueKey}
      showAppInput={false}
      showAppRecipientInfo={false}
      showCreatorInput
      showMediaHeader
    />
  );
};
