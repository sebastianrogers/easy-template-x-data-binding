// Add explicit `.js` extensions to relative specifiers in generated
// declaration files so consumers using `moduleResolution: "node16"` /
// `"nodenext"` can resolve them (TS2834 / TS2305, see issue #31).
// Runs after `tsc -p tsconfig.types.json --emitDeclarationOnly`.
// Source files stay extensionless: the rollup and jest toolchains
// resolve those directly, so only the published `.d.ts` need this.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const typesDir = resolve(dirname(fileURLToPath(import.meta.url)), "../dist/types");

const specifierPattern = /((?:from|import)\s+["'])(\.[^"']*?)(["'])/g;

function visit(dir) {
    for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) {
            visit(path);
        } else if (path.endsWith(".d.ts")) {
            const original = readFileSync(path, "utf8");
            const updated = original.replace(specifierPattern, (_match, open, spec, close) => {
                if (spec.endsWith(".js") || spec.endsWith(".ts") || spec.endsWith(".json")) {
                    return `${open}${spec}${close}`;
                }
                if (spec === ".") {
                    return `${open}./index.js${close}`;
                }
                // Directory import (e.g. "./office") -> "./office/index.js"
                if (statSync(resolve(dirname(path), spec, "index.d.ts"), { throwIfNoEntry: false })?.isFile()) {
                    return `${open}${spec}/index.js${close}`;
                }
                return `${open}${spec}.js${close}`;
            });
            if (updated !== original) {
                writeFileSync(path, updated);
            }
        }
    }
}

visit(typesDir);
