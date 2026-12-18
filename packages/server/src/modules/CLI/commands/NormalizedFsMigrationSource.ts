import * as fs from 'fs/promises';
import * as path from 'path';
import type { Knex } from 'knex';

/**
 * Resolves both TypeScript and compiled JavaScript migration files while
 * normalizing migration names to `.js` so `ts-node` dev CLI runs stay
 * compatible with `knex_migrations` rows recorded by compiled builds.
 */
export class NormalizedFsMigrationSource
  implements Knex.MigrationSource<string>
{
  constructor(private readonly directory: string) {}

  public async getMigrations(): Promise<string[]> {
    const entries = await fs.readdir(this.directory, { withFileTypes: true });
    const byCanonicalName = new Map<string, string>();

    for (const entry of entries) {
      if (!entry.isFile()) continue;

      const fileName = entry.name;
      if (fileName.endsWith('.d.ts') || fileName.endsWith('.map')) continue;
      if (!fileName.endsWith('.js') && !fileName.endsWith('.ts')) continue;

      const canonicalName = this.getMigrationName(fileName);
      const existing = byCanonicalName.get(canonicalName);

      // Prefer compiled `.js` if both `.js` and `.ts` exist in the same folder.
      if (!existing || fileName.endsWith('.js')) {
        byCanonicalName.set(canonicalName, fileName);
      }
    }

    return [...byCanonicalName.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, fileName]) => fileName);
  }

  public getMigrationName(migration: string): string {
    return migration.endsWith('.ts')
      ? `${migration.slice(0, -3)}.js`
      : migration;
  }

  public async getMigration(migration: string): Promise<Knex.Migration> {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const loaded = require(path.resolve(this.directory, migration));
    return loaded?.up ? loaded : (loaded?.default ?? loaded);
  }
}
