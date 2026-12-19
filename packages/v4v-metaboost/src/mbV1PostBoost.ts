import { V4V_ACTION_TYPE } from './mbrssV1CreateBoost.js';
import type { PostMbrssV1BoostTransport } from './mbrssV1PostBoost.js';
import type { MbV1CreateBoostIngestBody } from './mbV1CreateBoost.js';
import {
  buildMbV1CreateBoostRequest,
  isMetaboostMbV1CreateBoostResponse,
} from './mbV1CreateBoost.js';
import { fetchMbV1BoostCapability } from './mbV1FetchCapability.js';
import {
  isMetaboostMbV1IngestNodeUrl,
  normalizeMetaboostMbV1IngestNodeUrl,
} from './mbV1IngestUrl.js';
import type { MetaBoost } from './metaBoost.js';
import { MetaboostCapabilityPreflightError } from './metaboostCapabilityPreflightError.js';
import { throwKnownMetaboostPostError } from './metaboostPostErrorHandling.js';

export type PostMbV1BoostResult = { posted: false } | { posted: true; messageGuid: string };

export type PostMbV1BoostAfterLargestSplitParams = {
  largestSplitSucceeded: boolean;
  metaBoost: MetaBoost;
  senderGuid: string | null;
  totalMsat: number;
  appName: string;
  appVersion?: string;
  message: string;
  yourName: string;
  transport: PostMbrssV1BoostTransport;
  onMetaboostUnreachable: () => Promise<void>;
};

export const postMbV1BoostAfterLargestSplit = async ({
  largestSplitSucceeded,
  metaBoost,
  senderGuid,
  totalMsat,
  appName,
  appVersion,
  message,
  yourName,
  transport,
  onMetaboostUnreachable,
}: PostMbV1BoostAfterLargestSplitParams): Promise<PostMbV1BoostResult> => {
  if (!largestSplitSucceeded || senderGuid === null || senderGuid.trim() === '') {
    return { posted: false };
  }

  try {
    await fetchMbV1BoostCapability(metaBoost.node, { senderGuid });
  } catch {
    await onMetaboostUnreachable();
    throw new MetaboostCapabilityPreflightError();
  }

  const roundedTotalMsat = Math.max(0, Math.round(totalMsat));
  const appVersionForRequest =
    appVersion !== undefined && appVersion.trim() !== '' ? appVersion : undefined;

  const requestBody = buildMbV1CreateBoostRequest({
    totalMsat: roundedTotalMsat,
    appName,
    appVersion: appVersionForRequest,
    action: V4V_ACTION_TYPE.BOOST,
    message,
    yourName,
  });

  const body: MbV1CreateBoostIngestBody = {
    ...requestBody,
    sender_guid: senderGuid,
  };
  const bodyJson = JSON.stringify(body);
  const ingestUrl = normalizeMetaboostMbV1IngestNodeUrl(metaBoost.node);
  const mint = await transport.mintAppAssertion({ ingestUrl, bodyJson });
  if (!isMetaboostMbV1IngestNodeUrl(mint.ingestUrl)) {
    throw new Error('Minted app assertion ingest URL must target mb-v1 endpoint');
  }

  let responseData: unknown;
  try {
    responseData = await transport.postIngest({
      ingestUrl: mint.ingestUrl,
      authorization: mint.authorization,
      bodyJson,
    });
  } catch (error: unknown) {
    throwKnownMetaboostPostError(error);
    throw error;
  }

  if (!isMetaboostMbV1CreateBoostResponse(responseData)) {
    throw new Error('Invalid MetaBoost mb-v1 response');
  }

  return { posted: true, messageGuid: responseData.message_guid };
};
