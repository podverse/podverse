'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';

import type { CrudAction } from '@podverse/helpers';
import { CRUD_MASK_NONE, crudMaskToActions, isCrudMask } from '@podverse/helpers';
import {
  ActionLink,
  Alert,
  Breadcrumbs,
  ManagementPageShell,
  PageHeaderActions,
  ResourceTableWithFilter,
  type SortDirection,
  StatusBadge,
  Table,
} from '@podverse/ui';

import { ManagementLoadingSpinnerOverlay } from '../../../components/LoadingSpinner/ManagementLoadingSpinnerOverlay';
import { useManagementTableChrome } from '../../../components/Table/managementTableChrome';
import { ManagementIconButtonLink } from '../../../lib/ManagementIconButtonLink';
import {
  canCreateAdmins,
  canDeleteAdmins,
  canReadAdmins,
  canUpdateAdmins,
} from '../../../lib/managementPermissions';
import { managementSearchParamsObject } from '../../../lib/managementTableUrl';
import { type AdminAccount, listAdmins } from '../../../lib/requests/admins';
import type { CurrentUser } from '../../../lib/requests/auth';
import { buildAdminEditPath, buildAdminPath, ROUTES } from '../../../lib/routes';
import { resolveManagementTableEmptyState } from '../../../lib/tableEmptyState';

import dataSurfaceBusyStyles from '../../../styles/managementDataSurfaceBusy.module.scss';

const CRUD_ACTION_LETTERS = {
  create: 'C',
  read: 'R',
  update: 'U',
  delete: 'D',
} as const satisfies Record<CrudAction, string>;

function crudLabel(value: number): string {
  if (!isCrudMask(value)) {
    return String(value);
  }
  if (value === CRUD_MASK_NONE) {
    return 'None';
  }
  return crudMaskToActions(value)
    .map((action) => CRUD_ACTION_LETTERS[action])
    .join('');
}

const ADMIN_COLUMN_IDS = [
  'id_text',
  'email',
  'username',
  'role',
  'feeds',
  'takedownReasons',
  'admins_perm',
  'stats_perm',
  'bucket',
] as const;

function sortAdmins(rows: AdminAccount[], sortKey: string, order: SortDirection): AdminAccount[] {
  const dir = order === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sortKey === 'feeds') {
      const va = a.permissions?.feeds_crud ?? 0;
      const vb = b.permissions?.feeds_crud ?? 0;
      return (va - vb) * dir;
    }
    if (sortKey === 'takedownReasons') {
      const va = a.permissions?.feed_takedown_reasons_crud ?? 0;
      const vb = b.permissions?.feed_takedown_reasons_crud ?? 0;
      return (va - vb) * dir;
    }
    if (sortKey === 'admins_perm') {
      const va = a.permissions?.admins_crud ?? 0;
      const vb = b.permissions?.admins_crud ?? 0;
      return (va - vb) * dir;
    }
    if (sortKey === 'stats_perm') {
      const va = a.permissions?.stats_crud ?? 0;
      const vb = b.permissions?.stats_crud ?? 0;
      return (va - vb) * dir;
    }
    if (sortKey === 'bucket') {
      const va = a.permissions?.bucket_crud ?? 0;
      const vb = b.permissions?.bucket_crud ?? 0;
      return (va - vb) * dir;
    }
    const av = a[sortKey as keyof AdminAccount];
    const bv = b[sortKey as keyof AdminAccount];
    return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
  });
}

export type AdminsListPageClientProps = {
  initialUser: CurrentUser;
};

export function AdminsListPageClient({ initialUser }: AdminsListPageClientProps) {
  const [user] = useState<CurrentUser>(initialUser);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const t = useTranslations('admins');
  const tStatsPage = useTranslations('statsPage');
  const tMisc = useTranslations('misc');
  const tc = useTranslations('common');
  const tsTable = useTranslations('tableShared');
  const tNav = useTranslations('nav');
  const chrome = useManagementTableChrome();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const basePath = pathname !== null && pathname !== '' ? pathname : ROUTES.ADMINS;
  const currentQueryParams = useMemo(
    () => managementSearchParamsObject(searchParams),
    [searchParams]
  );
  const urlSearch = searchParams.get('search') ?? '';

  const [sortBy, setSortBy] = useState<string>('id_text');
  const [sortOrder, setSortOrder] = useState<SortDirection>('asc');

  const canCreate = canCreateAdmins(user);

  useEffect(() => {
    let cancelled = false;

    const loadAdmins = async () => {
      try {
        const list = await listAdmins();
        if (!cancelled) {
          setAdmins(list);
        }
      } catch (err) {
        if (!cancelled) {
          setError(t('failedToLoad'));
          console.error('Error loading admins:', err);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadAdmins();

    return () => {
      cancelled = true;
    };
  }, [t]);

  const sortedAdmins = useMemo(
    () => sortAdmins(admins, sortBy, sortOrder),
    [admins, sortBy, sortOrder]
  );

  const filteredAdmins = useMemo(() => {
    const q = urlSearch.trim().toLowerCase();
    if (q === '') {
      return sortedAdmins;
    }
    return sortedAdmins.filter(
      (a) =>
        (a.email ?? '').toLowerCase().includes(q) ||
        (a.username ?? '').toLowerCase().includes(q) ||
        (a.id_text ?? '').toLowerCase().includes(q) ||
        (a.role ?? '').toLowerCase().includes(q)
    );
  }, [sortedAdmins, urlSearch]);

  const columns = useMemo(
    () => [
      {
        header: t('tableHeaders.id'),
        id: 'id_text',
        label: t('tableHeaders.id'),
        sortAriaLabel: chrome.sortAriaForColumn(String(t('tableHeaders.id'))),
        sortKey: 'id_text',
      },
      {
        header: t('tableHeaders.email'),
        id: 'email',
        label: t('tableHeaders.email'),
        sortAriaLabel: chrome.sortAriaForColumn(String(t('tableHeaders.email'))),
        sortKey: 'email',
      },
      {
        header: tMisc('username'),
        id: 'username',
        label: tMisc('username'),
        sortAriaLabel: chrome.sortAriaForColumn(String(tMisc('username'))),
        sortKey: 'username',
      },
      {
        header: t('tableHeaders.role'),
        id: 'role',
        label: t('tableHeaders.role'),
        sortAriaLabel: chrome.sortAriaForColumn(String(t('tableHeaders.role'))),
        sortKey: 'role',
      },
      {
        header: t('tableHeaders.feeds'),
        id: 'feeds',
        label: t('tableHeaders.feeds'),
        sortAriaLabel: chrome.sortAriaForColumn(String(t('tableHeaders.feeds'))),
        sortKey: 'feeds',
      },
      {
        header: t('permissions.takedownReasons'),
        id: 'takedownReasons',
        label: t('permissions.takedownReasons'),
        sortAriaLabel: chrome.sortAriaForColumn(String(t('permissions.takedownReasons'))),
        sortKey: 'takedownReasons',
      },
      {
        header: t('tableHeaders.admins'),
        id: 'admins_perm',
        label: t('tableHeaders.admins'),
        sortAriaLabel: chrome.sortAriaForColumn(String(t('tableHeaders.admins'))),
        sortKey: 'admins_perm',
      },
      {
        header: tStatsPage('title'),
        id: 'stats_perm',
        label: tStatsPage('title'),
        sortAriaLabel: chrome.sortAriaForColumn(String(tStatsPage('title'))),
        sortKey: 'stats_perm',
      },
      {
        header: t('tableHeaders.bucket'),
        id: 'bucket',
        label: t('tableHeaders.bucket'),
        sortAriaLabel: chrome.sortAriaForColumn(String(t('tableHeaders.bucket'))),
        sortKey: 'bucket',
      },
    ],
    [chrome, t]
  );

  const adminsTableEmptyState = resolveManagementTableEmptyState({
    filteredEmptyMessage: tsTable('noResults'),
    hasDataInSystem: loading ? undefined : admins.length > 0,
    hasVisibleRows: filteredAdmins.length > 0,
    systemEmptyMessage: chrome.systemEmptyMessage,
  });

  return (
    <ManagementPageShell
      headerBreadcrumbs={
        <Breadcrumbs
          LinkComponent={Link}
          navAriaLabel={tc('breadcrumbNav')}
          items={[{ href: ROUTES.DASHBOARD, label: tNav('dashboard') }, { label: t('title') }]}
        />
      }
      title={t('title')}
      headerChildren={
        <PageHeaderActions>
          {canCreate && (
            <ActionLink href="/admins/new" variant="primary" LinkComponent={Link}>
              {t('createAdmin')}
            </ActionLink>
          )}
        </PageHeaderActions>
      }
    >
      <ManagementLoadingSpinnerOverlay isLoading={loading} />
      <Alert>{error}</Alert>
      {!error && (
        <div
          aria-busy={loading ? true : undefined}
          className={loading ? dataSurfaceBusyStyles.dataSurfaceBusy : undefined}
        >
          <ResourceTableWithFilter<AdminAccount>
            actions={{
              LinkComponent: ManagementIconButtonLink,
              editHref: (adminRow) => buildAdminEditPath(adminRow.id),
              viewHref: (adminRow) => buildAdminPath(adminRow.id),
              labels: {
                delete: tMisc('delete'),
                edit: tMisc('edit'),
                view: tc('view'),
              },
            }}
            allColumnIds={[...ADMIN_COLUMN_IDS]}
            basePath={basePath}
            columns={columns}
            currentQueryParams={currentQueryParams}
            deleteConfirm={{
              ...chrome.deleteConfirmLabels,
              message: () => '',
              modalAriaLabel: chrome.deleteConfirmLabels.modalAriaLabel,
            }}
            emptyState={adminsTableEmptyState}
            filterableColumnIds={[...ADMIN_COLUMN_IDS]}
            getRowActions={(adminRow) => {
              const isTargetSuperuser = adminRow.role === 'superuser';
              const canViewRow = canReadAdmins(user);
              const canEditRow =
                canUpdateAdmins(user) &&
                (user.role === 'superuser' || !isTargetSuperuser) &&
                !isTargetSuperuser;
              const canDeleteRow =
                canDeleteAdmins(user) && adminRow.id !== user.id && !isTargetSuperuser;
              return {
                delete: canDeleteRow ? 'enabled' : 'hidden',
                edit: canEditRow ? 'enabled' : 'hidden',
                view: canViewRow ? 'enabled' : 'hidden',
              };
            }}
            getRowKey={(adminRow) => adminRow.id_text}
            initialColumns={[...ADMIN_COLUMN_IDS]}
            initialSearch={urlSearch}
            labels={{
              ...chrome.filterLabels,
              actionsColumn: tc('actions'),
            }}
            paginationMode="page"
            renderCells={(adminRow) => (
              <>
                <Table.Cell>{adminRow.id_text}</Table.Cell>
                <Table.Cell>{adminRow.email ?? '-'}</Table.Cell>
                <Table.Cell>{adminRow.username ?? '-'}</Table.Cell>
                <Table.Cell>
                  <StatusBadge variant={adminRow.role === 'superuser' ? 'success' : 'neutral'}>
                    {adminRow.role}
                  </StatusBadge>
                </Table.Cell>
                <Table.Cell>{crudLabel(adminRow.permissions?.feeds_crud ?? 0)}</Table.Cell>
                <Table.Cell>
                  {crudLabel(adminRow.permissions?.feed_takedown_reasons_crud ?? 0)}
                </Table.Cell>
                <Table.Cell>{crudLabel(adminRow.permissions?.admins_crud ?? 0)}</Table.Cell>
                <Table.Cell>{crudLabel(adminRow.permissions?.stats_crud ?? 0)}</Table.Cell>
                <Table.Cell>{crudLabel(adminRow.permissions?.bucket_crud ?? 0)}</Table.Cell>
              </>
            )}
            rows={filteredAdmins}
            searchSyncParams={{ page: '1' }}
            sortBy={sortBy}
            sortOrder={sortOrder}
            sortableColumnIds={[...ADMIN_COLUMN_IDS]}
            onSortChange={(key, order) => {
              setSortBy(key);
              setSortOrder(order);
            }}
          />
        </div>
      )}
    </ManagementPageShell>
  );
}
