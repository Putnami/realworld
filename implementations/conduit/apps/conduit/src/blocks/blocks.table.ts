import { Column, DateIso, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** Who blocked whom. */
export const BlocksTable = Table('blocks', {
  blockerId: Key(Uuid),
  blockedId: Key(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
});

export const blocksMigrations = {
  name: 'blocks-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'blocks',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261222000200-create-blocks',
          sql: `CREATE TABLE blocks (
            blocker_id UUID NOT NULL,
            blocked_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (blocker_id, blocked_id),
            CHECK (blocker_id <> blocked_id)
          );
          CREATE INDEX blocks_blocker_created ON blocks (blocker_id, created_at DESC);`,
          down: 'DROP TABLE blocks;',
        },
        {
          name: '20261222000300-index-blocks-blocked',
          sql: 'CREATE INDEX blocks_blocked ON blocks (blocked_id);',
          down: 'DROP INDEX blocks_blocked;',
        },
      ],
    }),
  ],
};
