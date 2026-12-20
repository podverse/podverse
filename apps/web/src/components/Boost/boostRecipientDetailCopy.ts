import type {
  BoostRecipientDetailKind,
  BoostRecipientDetailSource,
  BoostRecipientTypeKind,
} from '@podverse/v4v-helpers';
import { boostRecipientDetailKinds, boostRecipientTypeKind } from '@podverse/v4v-helpers';

type Translator = (key: string) => string;

export type BoostRecipientDetailLine = {
  kind: BoostRecipientDetailKind;
  label: string;
  value: string;
};

const typeLabel = (kind: BoostRecipientTypeKind, rawType: string, tValue: Translator): string => {
  switch (kind) {
    case 'lightningAddress':
      return tValue('nwc.lightning_address');
    case 'node':
      return tValue('recipient.type_node');
    case 'other':
      return rawType;
  }
};

const detailValue = (
  kind: BoostRecipientDetailKind,
  recipient: BoostRecipientDetailSource,
  tValue: Translator,
  tMisc: Translator
): string => {
  switch (kind) {
    case 'address':
      return recipient.address;
    case 'type':
      return typeLabel(boostRecipientTypeKind(recipient.type), recipient.type, tValue);
    case 'fee':
      return recipient.fee === true ? tMisc('yes') : tMisc('no');
    case 'customKey':
      return recipient.customKey?.trim() ?? '';
    case 'customValue':
      return recipient.customValue?.trim() ?? '';
    case 'split':
      return String(recipient.split ?? '');
  }
};

const detailLabel = (kind: BoostRecipientDetailKind, tValue: Translator): string => {
  switch (kind) {
    case 'address':
      return tValue('recipient.address');
    case 'type':
      return tValue('recipient.type');
    case 'fee':
      return tValue('recipient.fee');
    case 'customKey':
      return tValue('recipient.custom_key');
    case 'customValue':
      return tValue('recipient.custom_value');
    case 'split':
      return tValue('recipient.split');
  }
};

export const boostRecipientDetailLines = (
  recipient: BoostRecipientDetailSource,
  tValue: Translator,
  tMisc: Translator
): BoostRecipientDetailLine[] =>
  boostRecipientDetailKinds(recipient).map((kind) => ({
    kind,
    label: detailLabel(kind, tValue),
    value: detailValue(kind, recipient, tValue, tMisc),
  }));
