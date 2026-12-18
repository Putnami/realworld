import { Database } from "@encore.dev/sdk/storage/postgres";

// The Conduit database. Encore provisions it and applies ./migrations before
// the service starts.
export const db = new Database("conduit", { migrations: "./migrations" });
