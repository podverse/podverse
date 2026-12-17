import { notFound } from 'next/navigation';

import { getConfig } from '../../config';
import { getCuratedStaticPageMetadata } from '../../lib/seo/curatedPageMetadata';
import { DonatePageClient } from './DonatePageClient';

export async function generateMetadata() {
  return getCuratedStaticPageMetadata('donate');
}

export default function DonatePage() {
  if (!getConfig().public.valueForValue.enabled) {
    notFound();
  }
  return <DonatePageClient />;
}
