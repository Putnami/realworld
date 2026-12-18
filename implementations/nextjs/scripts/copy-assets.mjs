// Copies the shared Conduit theme and default avatar from the spec hub into public/.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const hub = join(root, "..", "..");
mkdirSync(join(root, "public"), { recursive: true });
copyFileSync(join(hub, "assets/theme/styles.css"), join(root, "public/styles.css"));
copyFileSync(join(hub, "assets/media/default-avatar.svg"), join(root, "public/default-avatar.svg"));
