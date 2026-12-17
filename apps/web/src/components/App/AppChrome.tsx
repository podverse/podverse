'use client';

import classNames from 'classnames';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { AppBarTitleProvider, AppWrapper, PageWrapper, PageWrapperMain } from '@podverse/ui';

import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import { useConfig } from '../../contexts/Config';
import { useLocalSettings } from '../../contexts/LocalSettings';
import { isEmbedPathname } from '../../lib/embed/isEmbedPathname';
import { isTasteProfileConsentPromptRequiredForAccount } from '../../lib/tasteProfileConsentRequired';
import { isTermsAcceptanceRequired } from '../../lib/termsAcceptanceRequired';
import { isValueForValueAgreementRestateRequiredForAccount } from '../../lib/valueForValueAgreementRequired';
import { SessionEndedNotice } from '../Auth/SessionEndedNotice';
import { SignInPushPrompt } from '../Auth/SignInPushPrompt';
import { BackgroundActivityOverlay } from '../BackgroundActivity/BackgroundActivityOverlay';
import { CookieConsentBanner } from '../Banner/CookieConsentBanner';
import { MembershipExpiredBanner } from '../Banner/MembershipExpiredBanner';
import { ChannelVisitEngagePlayback } from '../ChannelSeen/ChannelVisitEngagePlayback';
import { ChannelVisitRouteSync } from '../ChannelSeen/ChannelVisitRouteSync';
import { LazyLoadedComponents } from '../LazyLoadedComponents/LazyLoadedComponents';
import { TasteProfileAgreementGate } from '../Legal/TasteProfileAgreementGate';
import { TermsAgreementGate } from '../Legal/TermsAgreementGate';
import { ValueForValueAgreementGate } from '../Legal/ValueForValueAgreementGate';
import { MediaPlayerController } from '../MediaPlayer/Controller/MediaPlayerController';
import { shouldShowServerEnvironmentDisclaimer } from '../Modal/serverEnvironmentDisclaimer';
import { NavBar } from '../NavBar/NavBar';
import { AnonymousPlaybackRestoreController } from '../Queue/AnonymousPlaybackRestoreController';
import { QueueController } from '../Queue/QueueController';
import { QueueResourcesAbridgedController } from '../Queue/QueueResourcesAbridgedController';
import { QueueResourcesVisibleRefresh } from '../Queue/QueueResourcesVisibleRefresh';
import { SideBar } from '../SideBar/SideBar';
import { WindowWrapper } from '../Window/WindowWrapper';

import styles from '../../styles/components/App/AppChrome.module.scss';

function SidebarTabMark() {
  return (
    <svg aria-hidden className={styles.mark} viewBox="0 0 10 18">
      <path
        d="M1.5 3.5h7M1.5 9h7M1.5 14.5h7"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.15"
      />
    </svg>
  );
}

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isEmbed = isEmbedPathname(pathname);
  const config = useConfig();
  const { loggedInAccount } = useAccount();
  const { serverEnvironmentDisclaimerAccepted, sidebarCollapsed, setSidebarCollapsed } =
    useLocalSettings();
  const tMisc = useTranslations('misc');
  const showDisclaimer =
    shouldShowServerEnvironmentDisclaimer(config.public.server_env) &&
    !serverEnvironmentDisclaimerAccepted;
  const showTerms =
    !showDisclaimer &&
    isTermsAcceptanceRequired(loggedInAccount, config.public.legal.terms.version);
  const onAccountAccess = pathname === ROUTES.ACCOUNT_ACCESS;
  const showTasteProfileConsent =
    !showDisclaimer &&
    !showTerms &&
    isTasteProfileConsentPromptRequiredForAccount(
      loggedInAccount,
      config.public.legal.tasteProfileAgreement.version
    );
  const showValueForValueAgreement =
    config.public.valueForValue.enabled &&
    !showDisclaimer &&
    !showTerms &&
    !showTasteProfileConsent &&
    isValueForValueAgreementRestateRequiredForAccount(
      loggedInAccount,
      config.public.legal.valueForValueAgreement.version
    );

  if (isEmbed) {
    return children;
  }

  if (showTerms && onAccountAccess) {
    return children;
  }

  if (showTerms) {
    return <TermsAgreementGate />;
  }

  if (showTasteProfileConsent) {
    return <TasteProfileAgreementGate />;
  }

  if (showValueForValueAgreement) {
    return <ValueForValueAgreementGate />;
  }

  return (
    <>
      <WindowWrapper>
        <AppBarTitleProvider>
          <AppWrapper>
            <div className={classNames(styles.shell, sidebarCollapsed && styles.collapsed)}>
              <SideBar />
              <button
                aria-controls="sidebar"
                aria-expanded={!sidebarCollapsed}
                aria-label={sidebarCollapsed ? tMisc('sidebar_show') : tMisc('sidebar_hide')}
                className={styles.toggle}
                type="button"
                onClick={() => {
                  setSidebarCollapsed((collapsed) => !collapsed);
                }}
              >
                <SidebarTabMark />
              </button>
              <PageWrapper>
                <NavBar />
                <MembershipExpiredBanner />
                <CookieConsentBanner />
                <PageWrapperMain>{children}</PageWrapperMain>
              </PageWrapper>
            </div>
          </AppWrapper>
        </AppBarTitleProvider>
        <LazyLoadedComponents />
        <BackgroundActivityOverlay />
        <SessionEndedNotice />
        <SignInPushPrompt />
      </WindowWrapper>
      <MediaPlayerController />
      <QueueController />
      <AnonymousPlaybackRestoreController />
      <QueueResourcesAbridgedController />
      <QueueResourcesVisibleRefresh />
      <ChannelVisitRouteSync />
      <ChannelVisitEngagePlayback />
    </>
  );
}
