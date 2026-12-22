import { Column, DateIso, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** Who blocked whom. */
export const BlocksTable = Table('blocks', {
  blockerId: Key(Uuid),
  blockedId: Key(Uuid),
  createdAt: Column(DateIso),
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
            created_at TIMESTAMPTZ NOT NULL,
            PRIMARY KEY (blocker_id, blocked_id)
          );
          CREATE INDEX blocks_blocked ON blocks (blocked_id);`,
          down: 'DROP TABLE blocks;',
        },
      ],
    }),
  ],
};
