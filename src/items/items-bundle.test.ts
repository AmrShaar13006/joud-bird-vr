/// <reference types="node" />
// The committed items bundle must match a fresh build of src/items, and src/items must stay
// free of anything Deno can't run. Fix a stale bundle with `npm run build:items`.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const lf = (s: string) => s.replace(/\r\n/g, '\n');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? [join(dir, e.name)] : [],
  );
}

describe('items bundle', () => {
  it('src/items imports only from src/items', () => {
    for (const f of sources(resolve('src/items'))) {
      for (const m of readFileSync(f, 'utf8').matchAll(/from\s+'([^']+)'/g)) {
        expect(m[1], f).toMatch(/^\.\.?\//);
        expect(resolve(f, '..', m[1]).startsWith(resolve('src/items')), `${f} imports ${m[1]}`).toBe(true);
      }
    }
  });

  it('is up to date (run `npm run build:items`)', async () => {
    const url = pathToFileURL(resolve('scripts/build-items.mjs')).href;
    const mod = (await import(/* @vite-ignore */ url)) as { OUT: string; buildItemsCode: () => Promise<string> };
    const code = await mod.buildItemsCode();
    expect(lf(readFileSync(mod.OUT, 'utf8')) === code, 'joud-items.js is out of date: run npm run build:items').toBe(true);
    expect(code).not.toMatch(/^\s*import\s/m);
  }, 60_000);
});
