'use client';

import classNames from 'classnames';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa6';

import { AppBarTitleProvider, AppWrapper, PageWrapper, PageWrapperMain } from '@podverse/ui';

import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import { useConfig } from '../../contexts/Config';
import { useLocalSettings } from '../../contexts/LocalSettings';
import { isEmbedPathname } from '../../lib/embed/isEmbedPathname';
import { isTasteProfileConsentPromptRequiredForAccount } from '../../lib/tasteProfileConsentRequired';
import { isTermsAcceptanceRequired } from '../../lib/termsAcceptanceRequired';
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
                className={classNames(styles.toggle, sidebarCollapsed && styles.toggleCollapsed)}
                type="button"
                onClick={() => {
                  setSidebarCollapsed((collapsed) => !collapsed);
                }}
              >
                {sidebarCollapsed ? (
                  <FaChevronRight aria-hidden className={styles.caret} />
                ) : (
                  <FaChevronLeft aria-hidden className={styles.caret} />
                )}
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
