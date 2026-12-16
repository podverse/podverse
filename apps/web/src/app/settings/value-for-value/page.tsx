import { buildNoindexMetadata } from '../../../lib/seo/buildNoindexMetadata';
import { ValueForValueSettingsClient } from './ValueForValueSettingsClient';

export async function generateMetadata() {
  return buildNoindexMetadata();
}

export default function ValueForValueSettingsPage() {
  return <ValueForValueSettingsClient />;
}
