export type DirectoryFilterScalar = string | number | boolean;

export type DirectoryFilterDocumentValue = DirectoryFilterScalar | string[] | null;

export type DirectoryFilterDocument = {
  id: string;
  values: Record<string, DirectoryFilterDocumentValue>;
};

export type DirectoryFilterClause =
  | { attribute: string; op: 'eq'; value: DirectoryFilterScalar }
  | { attribute: string; op: 'in'; value: DirectoryFilterScalar[] };

export type DirectoryFilterSort = {
  attribute: string;
  direction: 'asc' | 'desc';
};

export type DirectoryFilterRankingRule =
  | 'words'
  | 'typo'
  | 'proximity'
  | 'attribute'
  | 'exactness'
  | 'sort'
  | { attribute: string; direction: 'asc' | 'desc' };

export type DirectoryFilterIndexSettings = {
  searchableAttributes: string[];
  filterableAttributes: string[];
  sortableAttributes: string[];
  rankingRules: DirectoryFilterRankingRule[];
};

export type DirectoryFilterSearchRequest = {
  indexUid: string;
  query: string;
  limit: number;
  offset: number;
  filter?: DirectoryFilterClause[];
  sort?: DirectoryFilterSort[];
};

export type DirectoryFilterSearchResult =
  | { status: 'ok'; hits: { id: string }[]; estimatedTotal: number }
  | { status: 'unavailable' }
  | { status: 'rejected' }
  | { status: 'timeout' };

export type DirectoryFilterWriteResult =
  | { status: 'skipped' }
  | { status: 'ready' }
  | { status: 'accepted'; taskUid: number }
  | { status: 'unavailable' }
  | { status: 'rejected' }
  | { status: 'timeout' };

export type DirectoryFilterMode = 'column' | 'off' | 'engine';

export type DirectoryFilterEngine = {
  readonly enabled: boolean;
  readonly mode: DirectoryFilterMode;
  search(request: DirectoryFilterSearchRequest): Promise<DirectoryFilterSearchResult>;
  ensureIndex(indexUid: string): Promise<DirectoryFilterWriteResult>;
  updateSettings(
    indexUid: string,
    settings: DirectoryFilterIndexSettings
  ): Promise<DirectoryFilterWriteResult>;
  upsertDocuments(
    indexUid: string,
    documents: DirectoryFilterDocument[]
  ): Promise<DirectoryFilterWriteResult>;
  deleteDocuments(indexUid: string, ids: string[]): Promise<DirectoryFilterWriteResult>;
  waitForTask(taskUid: number, timeoutMs: number): Promise<DirectoryFilterWriteResult>;
};
