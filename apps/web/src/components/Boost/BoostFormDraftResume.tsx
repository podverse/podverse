'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import type { DTOItem } from '@podverse/helpers';

import { ROUTES } from '../../constants/routes';
import { useConfig } from '../../contexts/Config';
import { useModals } from '../../contexts/Modals';
import { getApiRequestService } from '../../factories/apiRequestService';
import { showToast } from '../Toast/Toast';
import { BOOST_FORM_DRAFT_KEY, parseBoostFormDraft } from './boostFormDraft';

const readDraftRaw = (): string | null => {
  try {
    return sessionStorage.getItem(BOOST_FORM_DRAFT_KEY);
  } catch {
    return null;
  }
};

const removeDraft = (): void => {
  try {
    sessionStorage.removeItem(BOOST_FORM_DRAFT_KEY);
  } catch {
    // The draft stays until a later visit can read it.
  }
};

export function BoostFormDraftResume() {
  const pathname = usePathname();
  const t = useTranslations();
  const valueForValueEnabled = useConfig().public.valueForValue.enabled;
  const { setModalBoost } = useModals();
  const resumedRawRef = useRef<string | null>(null);
  const resumeGenerationRef = useRef(0);
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    if (!valueForValueEnabled) {
      return;
    }
    if (pathname === ROUTES.VALUE_FOR_VALUE) {
      resumedRawRef.current = null;
      resumeGenerationRef.current += 1;
      return;
    }

    const raw = readDraftRaw();
    if (raw === null || raw === '') {
      return;
    }
    const draft = parseBoostFormDraft(raw);
    if (draft === null) {
      removeDraft();
      return;
    }
    if (draft.channelIdText === '') {
      return;
    }
    if (resumedRawRef.current === raw) {
      return;
    }
    resumedRawRef.current = raw;
    const generation = resumeGenerationRef.current;

    void (async () => {
      try {
        const channel = await getApiRequestService().reqChannelGetByIdOrIdText(draft.channelIdText);
        if (generation !== resumeGenerationRef.current) {
          return;
        }
        if (pathnameRef.current === ROUTES.VALUE_FOR_VALUE) {
          return;
        }
        let item: DTOItem | null = null;
        if (draft.itemIdText !== null) {
          try {
            item = await getApiRequestService().reqItemGetByIdOrIdText(draft.itemIdText);
          } catch {
            item = null;
          }
        }
        if (generation !== resumeGenerationRef.current) {
          return;
        }
        if (pathnameRef.current === ROUTES.VALUE_FOR_VALUE) {
          return;
        }
        setModalBoost({ channel, item });
      } catch {
        if (generation !== resumeGenerationRef.current) {
          return;
        }
        removeDraft();
        showToast(t('value.payment_methods.draft_error'), 'error');
      }
    })();
  }, [pathname, setModalBoost, t, valueForValueEnabled]);

  return null;
}
