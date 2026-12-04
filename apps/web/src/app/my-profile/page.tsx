import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { buildNoindexMetadata } from '../../lib/seo/buildNoindexMetadata';
import { getSSRAuthState } from '../../utils/auth/ssrAuth';
import { MyProfileLoginRequired } from './MyProfileLoginRequired';
import { MyProfilePageClient } from './MyProfilePageClient';

type MyProfileSearchParams = {
  tab?: string | string[];
};

type MyProfilePageProps = {
  searchParams: Promise<MyProfileSearchParams>;
};

export async function generateMetadata() {
  return buildNoindexMetadata();
}

function isClipsTab(tab: string | string[] | undefined): boolean {
  if (Array.isArray(tab)) {
    return tab.includes('clips');
  }
  return tab === 'clips';
}

export default async function MyProfilePage({ searchParams }: MyProfilePageProps) {
  const authState = await getSSRAuthState();

  if (authState.status === 'signed_in') {
    return <MyProfilePageClient ssrAccount={authState.account} />;
  }

  if (authState.status === 'unknown') {
    redirect('/');
  }

  const params = await searchParams;
  const tFeatures = await getTranslations('features');
  const title = isClipsTab(params.tab) ? tFeatures('my_clips') : tFeatures('my_profile');
  return <MyProfileLoginRequired title={title} />;
}
