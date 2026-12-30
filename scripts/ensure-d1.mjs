// Deploy step: finds the D1 database by name (creating it the first time) and writes its ID into
// wrangler.jsonc for this run. Database IDs aren't secret; this just saves a manual setup step.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const NAME = 'ease-in';
const PLACEHOLDER = '00000000-0000-0000-0000-000000000000';
const wrangler = (...args) =>
  execFileSync('npx', ['wrangler', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const find = () => JSON.parse(wrangler('d1', 'list', '--json')).find((db) => db.name === NAME);

const config = readFileSync('wrangler.jsonc', 'utf8');
if (!config.includes(PLACEHOLDER)) {
  console.log('wrangler.jsonc already has a database ID.');
} else {
  if (!find()) wrangler('d1', 'create', NAME);
  const id = find()?.uuid;
  if (!id) throw new Error(`Could not find or create the "${NAME}" database.`);
  writeFileSync('wrangler.jsonc', config.replace(PLACEHOLDER, id));
  console.log(`Using D1 database ${id}.`);
}
