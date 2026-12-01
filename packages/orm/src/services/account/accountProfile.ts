import type { Account } from '@orm/entities/account/account.js';
import { AccountProfile } from '@orm/entities/account/accountProfile.js';
import { BaseOneService } from '@orm/services/base/baseOneService.js';
import {
  flushDirectoryFilterPending,
  noteDirectoryFilter,
} from '@orm/services/directoryFilter/directoryFilterIndexNote.js';
import type { EntityManager } from 'typeorm';

import { SharableStatusEnum } from '@podverse/helpers';

export type AccountProfileDto = {
  display_name?: string | null;
  bio?: string | null;
};

/** Trimmed display name that can be stored on a directory account document. */
export function directoryFilterAccountDisplayName(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** Public accounts with a non-empty display name are the account documents. */
export function accountIsDirectoryIndexed(
  sharableStatusId: number | null | undefined,
  displayName: string | null | undefined
): boolean {
  return (
    sharableStatusId === SharableStatusEnum.Public &&
    directoryFilterAccountDisplayName(displayName) !== null
  );
}

async function noteAccountProfileDirectoryFilter(
  account: Account,
  previousDisplayName: string | null | undefined,
  savedDisplayName: string | null | undefined
): Promise<void> {
  if (account.sharable_status_id !== SharableStatusEnum.Public) {
    return;
  }
  const previousName = directoryFilterAccountDisplayName(previousDisplayName);
  const savedName = directoryFilterAccountDisplayName(savedDisplayName);
  if (previousName === savedName) {
    return;
  }
  const indexedBefore = accountIsDirectoryIndexed(account.sharable_status_id, previousName);
  const indexedAfter = accountIsDirectoryIndexed(account.sharable_status_id, savedName);
  const nameBecameEmpty = savedName === null;
  const noLongerIndexed = indexedBefore && !indexedAfter;
  noteDirectoryFilter({
    kind: 'account',
    id: account.id_text,
    op: 'sync',
    wait: nameBecameEmpty || noLongerIndexed,
  });
  await flushDirectoryFilterPending();
}

export class AccountProfileService extends BaseOneService<AccountProfile, 'account'> {
  constructor(transactionalEntityManager?: EntityManager) {
    super(AccountProfile, 'account', transactionalEntityManager);
  }

  async update(account: Account, dto: AccountProfileDto): Promise<AccountProfile> {
    // Trim display_name and set to null if empty/whitespace
    let display_name: string | null = dto.display_name ?? null;
    if (display_name !== null && typeof display_name === 'string') {
      display_name = display_name.trim();
      if (display_name === '') {
        display_name = null;
      }
    }

    // Trim bio
    let bio: string | null = dto.bio ?? null;
    if (bio !== null && typeof bio === 'string') {
      bio = bio ? bio.trim() : null;
    }

    const finalDto = {
      display_name,
      bio,
    };

    const previous = await this.repositoryReadWrite.findOne({
      where: { account: { id: account.id } },
    });
    const saved = await super._update(account, finalDto);
    await noteAccountProfileDirectoryFilter(account, previous?.display_name, saved.display_name);
    return saved;
  }
}
