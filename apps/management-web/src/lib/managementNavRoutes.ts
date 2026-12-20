import {
  canReadBillingAccount,
  canReadBillingChannels,
  canReadBillingProcessorProducts,
  canReadBillingWebhookEvents,
  canReadEmbedDemo,
  canReadFeeds,
  canReadNotifications,
  canReadStats,
  canReadStorage,
} from './managementPermissions';
import type { CurrentUser } from './requests/auth';
import { ROUTES } from './routes';

export type ManagementNavSection =
  | 'feedFlagStatus'
  | 'stats'
  | 'database'
  | 'products'
  | 'billing'
  | 'web'
  | 'notifications'
  | 'admins'
  | 'users'
  | 'workers'
  | 'storage';

export type ManagementAppNavContext = {
  bucketStorageEnabled: boolean;
};

export type ManagementNavRoute = {
  section: ManagementNavSection;
  href: string;
  visible: (user: CurrentUser, ctx: ManagementAppNavContext) => boolean;
};

const defaultNavContext: ManagementAppNavContext = {
  bucketStorageEnabled: false,
};

const isAdminsReadable = (user: CurrentUser): boolean =>
  user.role === 'superuser' || Boolean(user.permissions && user.permissions.admins_crud >= 2);

const isDatabaseReadable = (user: CurrentUser): boolean =>
  user.role === 'superuser' ||
  Boolean(
    user.permissions &&
    (user.permissions.feeds_crud >= 2 || user.permissions.feed_takedown_reasons_crud >= 2)
  );

const isUsersReadable = (user: CurrentUser): boolean => user.role === 'superuser';

const isProductsReadable = (user: CurrentUser): boolean => user.role === 'superuser';

const ROUTES_LIST: ManagementNavRoute[] = [
  {
    section: 'feedFlagStatus',
    href: ROUTES.FEEDS,
    visible: (user) => canReadFeeds(user),
  },
  { section: 'stats', href: ROUTES.STATS, visible: (user) => canReadStats(user) },
  { section: 'database', href: ROUTES.DATABASE, visible: (user) => isDatabaseReadable(user) },
  { section: 'products', href: ROUTES.PRODUCTS, visible: (user) => isProductsReadable(user) },
  {
    section: 'billing',
    href: ROUTES.BILLING,
    visible: (user) =>
      canReadBillingChannels(user) ||
      canReadBillingProcessorProducts(user) ||
      canReadBillingWebhookEvents(user) ||
      canReadBillingAccount(user),
  },
  { section: 'web', href: ROUTES.WEB, visible: (user) => canReadEmbedDemo(user) },
  {
    section: 'notifications',
    href: ROUTES.NOTIFICATIONS,
    visible: (user) => canReadNotifications(user),
  },
  { section: 'admins', href: ROUTES.ADMINS, visible: (user) => isAdminsReadable(user) },
  { section: 'users', href: ROUTES.USERS, visible: (user) => isUsersReadable(user) },
  { section: 'workers', href: ROUTES.WORKERS, visible: () => true },
  {
    section: 'storage',
    href: ROUTES.STORAGE,
    visible: (user, ctx) => canReadStorage(user) && ctx.bucketStorageEnabled,
  },
];

export function getManagementAppRoutesForUser(
  user: CurrentUser,
  ctx: ManagementAppNavContext = defaultNavContext
): ManagementNavRoute[] {
  return ROUTES_LIST.filter((r) => r.visible(user, ctx));
}

export type DashboardI18nTitleKey =
  | 'dashboard.feedFlagStatus.title'
  | 'statsPage.title'
  | 'database.title'
  | 'productMemberships.breadcrumbProducts'
  | 'billing.pageTitle'
  | 'webHub.pageTitle'
  | 'misc.notifications'
  | 'dashboard.admins.title'
  | 'misc.users'
  | 'dashboard.workers.title'
  | 'storage.title';

export type DashboardI18nDescriptionKey =
  | 'feedFlagStatus.description'
  | 'stats.description'
  | 'database.description'
  | 'products.description'
  | 'billing.description'
  | 'web.description'
  | 'notifications.description'
  | 'admins.description'
  | 'users.description'
  | 'workers.description'
  | 'storage.description';

const titleKeys: Record<ManagementNavSection, DashboardI18nTitleKey> = {
  feedFlagStatus: 'dashboard.feedFlagStatus.title',
  stats: 'statsPage.title',
  database: 'database.title',
  products: 'productMemberships.breadcrumbProducts',
  billing: 'billing.pageTitle',
  web: 'webHub.pageTitle',
  notifications: 'misc.notifications',
  admins: 'dashboard.admins.title',
  users: 'misc.users',
  workers: 'dashboard.workers.title',
  storage: 'storage.title',
};

const descriptionKeys: Record<ManagementNavSection, DashboardI18nDescriptionKey> = {
  feedFlagStatus: 'feedFlagStatus.description',
  stats: 'stats.description',
  database: 'database.description',
  products: 'products.description',
  billing: 'billing.description',
  web: 'web.description',
  notifications: 'notifications.description',
  admins: 'admins.description',
  users: 'users.description',
  workers: 'workers.description',
  storage: 'storage.description',
};

export function dashboardI18nTitleKey(section: ManagementNavSection): DashboardI18nTitleKey {
  return titleKeys[section];
}

export function dashboardI18nDescriptionKey(
  section: ManagementNavSection
): DashboardI18nDescriptionKey {
  return descriptionKeys[section];
}
