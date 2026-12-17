import { notFound } from 'next/navigation';

import { getConfig } from '../../../config';
import { buildNoindexMetadata } from '../../../lib/seo/buildNoindexMetadata';
import { ValueForValueSettingsClient } from './ValueForValueSettingsClient';

export async function generateMetadata() {
  return buildNoindexMetadata();
}

export default function ValueForValueSettingsPage() {
  if (!getConfig().public.valueForValue.enabled) {
    notFound();
  }
  return <ValueForValueSettingsClient />;
}
