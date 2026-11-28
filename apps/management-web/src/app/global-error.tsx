'use client';

import { GlobalErrorBoundaryShell, useGlobalErrorTranslations } from '@podverse/ui';

type GlobalErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  const { tErrors, tMisc } = useGlobalErrorTranslations(
    (locale) => import(`../../i18n/compiled/${locale}.json`),
    () => import('../../i18n/compiled/en-US.json')
  );

  return (
    <GlobalErrorBoundaryShell
      title={tErrors('global_title')}
      message={tErrors('global_message')}
      tryAgainLabel={tMisc('try_again')}
      reloadLabel={tMisc('reload_page')}
      detailsSummaryLabel={tErrors('details_development_only')}
      error={error}
      onReset={reset}
      showDetails={process.env.NODE_ENV === 'development'}
    />
  );
}
