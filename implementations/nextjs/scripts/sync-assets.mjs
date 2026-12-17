// Copies the shared RealWorld theme and default avatar from the spec hub
// into public/, so that they are served at /styles.css and /default-avatar.svg.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const assets = join(root, "..", "..", "assets");
mkdirSync(join(root, "public"), { recursive: true });
copyFileSync(join(assets, "theme", "styles.css"), join(root, "public", "styles.css"));
copyFileSync(join(assets, "media", "default-avatar.svg"), join(root, "public", "default-avatar.svg"));
