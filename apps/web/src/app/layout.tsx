import type { Metadata } from 'next';
import { cookies } from 'next/headers';

import type { QueueResourcesAbridgedIndex } from '@podverse/helpers';
import { generateQueueResourceAbridgedIndex } from '@podverse/helpers';

import { AppChrome } from '../components/App/AppChrome';
import { AuthSessionChecker } from '../components/Auth/AuthSessionChecker';
import { FavIcons } from '../components/Head/FavIcons';
import { RouteAwareFontPreloads } from '../components/Head/RouteAwareFontPreloads';
import { RuntimeConfigScript } from '../components/Head/RuntimeConfigScript';
import { ClearStoredNwcBrowserSecrets } from '../components/Value/ClearStoredNwcBrowserSecrets';
import { getConfig, getWebOrigin } from '../config';
import { getCustomThemeCssText } from '../config/custom-themes.server';
import { getConfigResolved } from '../config/loadPublicClientConfig.server';
import { resolveWebRuntimeConfigForRequest } from '../config/resolve-runtime-config.server';
import { ASSETS } from '../constants/assets';
import { getSSRApiRequestService } from '../factories/apiRequestService';
import { useLocaleDetect } from '../hooks/useLocaleDetect';
import { decodeJwtPayloadUnverified } from '../lib/auth/jwtPayload';
import { isTermsAcceptanceRequired } from '../lib/termsAcceptanceRequired';
import { Providers } from '../providers/Providers';
import { getSSRAuthState, getSSRJwtFromCookies } from '../utils/auth/ssrAuth';
import { getParsedLocalSettings } from '../utils/localSettings/localSettings';
import { toUITheme } from '../utils/localSettings/uiTheme';

import '../styles/index.scss';

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await getConfigResolved();
  const brandName = resolved.public.brand.name;
  const envConfig = getConfig();
  const defaultOpenGraphImage = new URL(
    envConfig.public.brand.logoLight || ASSETS.IMAGES.BRANDING.BRAND.LOGO,
    getWebOrigin()
  ).toString();

  return {
    metadataBase: new URL(getWebOrigin()),
    title: {
      default: brandName,
      template: `%s | ${brandName}`,
    },
    openGraph: {
      siteName: brandName,
      images: [{ url: defaultOpenGraphImage }],
    },
  };
}

async function loadCompiledMessages(locale: string) {
  try {
    return (await import(`../../i18n/compiled/${locale}.json`)).default;
  } catch {
    const base = locale.split('-')[0];
    if (base) {
      try {
        return (await import(`../../i18n/compiled/${base}.json`)).default;
      } catch {
        // do nothing
      }
    }

    return (await import('../../i18n/compiled/en-US.json')).default;
  }
}

async function loadQueueSummary(
  ssrApiRequestService: ReturnType<typeof getSSRApiRequestService>
): Promise<QueueResourcesAbridgedIndex | null> {
  try {
    const response = await ssrApiRequestService.reqQueueResourcesGetAllByAccountAbridged();
    return generateQueueResourceAbridgedIndex(response);
  } catch {
    return null;
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const ssrLocalSettings = getParsedLocalSettings(cookieStore);
  const ssrUITheme = toUITheme(ssrLocalSettings.uit);

  const jwt = await getSSRJwtFromCookies();
  const ssrApiRequestService = getSSRApiRequestService(jwt);

  const [runtimeConfig, config, authState, categoriesResponse, queueSummary] = await Promise.all([
    resolveWebRuntimeConfigForRequest(),
    getConfigResolved(),
    getSSRAuthState(),
    ssrApiRequestService.reqCategoryGetAll(),
    jwt ? loadQueueSummary(ssrApiRequestService) : null,
  ]);
  const { account: ssrLoggedInAccount, sessionEndedNotice } = authState;
  const customThemeCssText = getCustomThemeCssText(runtimeConfig);
  const ssrShouldLogout = !!(jwt && !ssrLoggedInAccount);
  let ssrAccountIdText: string | null = null;
  if (ssrShouldLogout && jwt) {
    const payload = decodeJwtPayloadUnverified(jwt);
    const idText = payload?.id_text;
    ssrAccountIdText = typeof idText === 'string' ? idText : null;
  }

  const locale = await useLocaleDetect(ssrLoggedInAccount);

  const termsAcceptanceRequired = isTermsAcceptanceRequired(
    ssrLoggedInAccount,
    config.public.legal.terms.version
  );
  const ssrQueueResourcesAbridgedIndex = termsAcceptanceRequired ? null : queueSummary;
  const categories = categoriesResponse.data;

  const messages = await loadCompiledMessages(locale);

  return (
    <html lang={locale} data-ui-theme={ssrUITheme}>
      <head>
        <RuntimeConfigScript runtimeConfig={runtimeConfig} />
        {customThemeCssText ? (
          <style id="pv-custom-theme-variables">{customThemeCssText}</style>
        ) : null}
        <RouteAwareFontPreloads />
        <FavIcons />
      </head>
      <body>
        <ClearStoredNwcBrowserSecrets />
        {ssrShouldLogout && (
          <AuthSessionChecker
            ssrShouldLogout={ssrShouldLogout}
            sessionEndedNotice={sessionEndedNotice}
            accountIdText={ssrAccountIdText}
          />
        )}
        {!ssrShouldLogout && (
          <Providers
            config={config}
            locale={locale}
            ssrLoggedInAccount={ssrLoggedInAccount}
            ssrLocalSettings={ssrLocalSettings}
            ssrQueueResourcesAbridgedIndex={ssrQueueResourcesAbridgedIndex}
            messages={messages}
            categories={categories}
          >
            <AppChrome>{children}</AppChrome>
          </Providers>
        )}
      </body>
    </html>
  );
}
