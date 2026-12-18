import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { NormalizedFsMigrationSource } from './NormalizedFsMigrationSource';

describe('NormalizedFsMigrationSource', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bc-migrations-'));
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('discovers .ts and .js migrations sorted by canonical name while ignoring .d.ts, maps, and directories', async () => {
    await fs.mkdir(path.join(tempDir, 'nested'));
    await fs.writeFile(path.join(tempDir, '20260102_second.ts'), '');
    await fs.writeFile(path.join(tempDir, '20260101_first.js'), '');
    await fs.writeFile(path.join(tempDir, '20260101_first.d.ts'), '');
    await fs.writeFile(path.join(tempDir, '20260101_first.js.map'), '');
    await fs.writeFile(path.join(tempDir, 'README.md'), '');

    const source = new NormalizedFsMigrationSource(tempDir);
    const migrations = await source.getMigrations();

    expect(migrations).toEqual(['20260101_first.js', '20260102_second.ts']);
  });

  it('prefers .js over .ts when both exist with the same basename', async () => {
    await fs.writeFile(path.join(tempDir, '20260101_dual.ts'), '');
    await fs.writeFile(path.join(tempDir, '20260101_dual.js'), '');

    const source = new NormalizedFsMigrationSource(tempDir);
    const migrations = await source.getMigrations();

    expect(migrations).toEqual(['20260101_dual.js']);
  });

  it('normalizes .ts migration names to .js', () => {
    const source = new NormalizedFsMigrationSource(tempDir);

    expect(source.getMigrationName('20260102_second.ts')).toBe(
      '20260102_second.js',
    );
    expect(source.getMigrationName('20260101_first.js')).toBe(
      '20260101_first.js',
    );
  });

  it('loads migration modules with up and down handlers', async () => {
    await fs.writeFile(
      path.join(tempDir, '20260103_loadable.ts'),
      'export const up = async () => "up";\nexport const down = async () => "down";\n',
    );

    const source = new NormalizedFsMigrationSource(tempDir);
    const migration = await source.getMigration('20260103_loadable.ts');

    await expect(migration.up({} as any)).resolves.toBe('up');
    await expect(migration.down?.({} as any)).resolves.toBe('down');
  });
});
