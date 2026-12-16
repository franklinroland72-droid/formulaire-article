import { readdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { lancer } from './harness.js';

const dossier = dirname(fileURLToPath(import.meta.url));
const fichiers = readdirSync(dossier).filter((f) => f.endsWith('.test.js')).sort();
for (const f of fichiers) await import(pathToFileURL(join(dossier, f)).href);
const echecs = await lancer();
process.exitCode = echecs ? 1 : 0;
