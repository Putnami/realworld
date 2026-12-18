import { useTxConnection } from '@putnami/database';

/** The request's connection: joins the request transaction when one is open. */
export const db = () => useTxConnection(undefined, 'write');
