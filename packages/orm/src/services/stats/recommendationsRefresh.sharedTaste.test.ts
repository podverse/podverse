import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const refreshSource = readFileSync(
  fileURLToPath(new URL('./recommendationsRefresh.ts', import.meta.url)),
  'utf8'
);
const influenceSource = readFileSync(
  fileURLToPath(new URL('./listenerIdentity/syncSharedTasteInfluence.ts', import.meta.url)),
  'utf8'
);

function sqlConstant(source: string, name: string): string {
  const start = source.indexOf(`const ${name} = \``);
  const from = start + `const ${name} = \``.length;
  const end = source.indexOf('`;', from);
  return source.slice(from, end);
}

describe('shared taste similarity', () => {
  it('builds show similarity only from rows that influence shared taste', () => {
    const similarity = sqlConstant(refreshSource, 'SIMILARITY_INSERT_SQL');
    const recommendations = sqlConstant(refreshSource, 'RECOMMENDATION_INSERT_SQL');
    expect(similarity).toContain('WHERE influences_shared_taste');
    expect(recommendations).not.toContain('influences_shared_taste');
    expect(sqlConstant(refreshSource, 'TASTE_TOUCHED_AT')).toContain('influence_updated_at');
    expect(sqlConstant(refreshSource, 'DIRTY_LISTENERS_SQL')).toContain('influence_updated_at');
  });

  it('sets the influence flag from a current Premium membership with stats tracking on', () => {
    expect(influenceSource).toContain('AccountMembershipEnum.Premium');
    expect(influenceSource).toContain('membership_expires_at IS NOT NULL');
    expect(influenceSource).toContain('membership_expires_at >= NOW()');
    expect(influenceSource).toContain('track_stats');
    expect(influenceSource).toContain('listener_identity.stats_listener');
    expect(influenceSource).toContain('influences_shared_taste IS DISTINCT FROM');
    const setClause = influenceSource.slice(
      influenceSource.indexOf('SET influences_shared_taste'),
      influenceSource.indexOf('FROM (')
    );
    expect(setClause).not.toContain('scores_updated_at');
  });
});
