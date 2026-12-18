// Copies the shared RealWorld theme and default avatar into ./public.
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..", "..", "..", "..");
const out = join(import.meta.dir, "..", "public");
mkdirSync(out, { recursive: true });
copyFileSync(join(root, "assets", "theme", "styles.css"), join(out, "styles.css"));
copyFileSync(join(root, "assets", "media", "default-avatar.svg"), join(out, "default-avatar.svg"));
