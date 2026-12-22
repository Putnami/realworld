import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { UserService } from '../identity';
import { BlockService } from './block.service';
import { BlocksTable, blocksMigrations } from './blocks.table';

export type { Block, BlockList, BlockListener, NewBlock } from './block.service';
export { BlockService } from './block.service';

/** The blocks module. */
export const blocksModule = () =>
  module('blocks')
    .require(UserService)
    .use(ownTables(BlocksTable))
    .use(blocksMigrations)
    .register(provideRepository(BlocksTable, { visibility: 'private' }))
    .provide(BlockService, { deps: [UserService, repositoryToken(BlocksTable)], visibility: 'public' });
