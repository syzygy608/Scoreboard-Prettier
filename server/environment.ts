import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const keys = [
  'DOMJUDGE_API_URL',
  'DOMJUDGE_USERNAME',
  'DOMJUDGE_PASSWORD',
  'DOMJUDGE_CONTEST_ID',
  'PROBLEM_BALLOON_COLORS',
  'RESOLVER_PIN',
];

export function readServerEnv(file = new URL('../.env', import.meta.url)) {
  let values: ReturnType<typeof parseEnv> = {};
  try {
    values = parseEnv(readFileSync(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  return Object.fromEntries(keys.map(key => [key, values[key] ?? process.env[key]]));
}
