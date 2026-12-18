import { hashApiKey } from './Auth.utils';
import { AuthApiKeyAuthorizeService } from './commands/AuthApiKeyAuthorization.service';
import { GenerateApiKey } from './commands/GenerateApiKey.service';
import { GetApiKeysTransformer } from './queries/GetApiKeys.transformer';

describe('API key security', () => {
  it('stores a SHA-256 hash instead of the plaintext key on generation', async () => {
    const insert = jest.fn().mockImplementation(async (row) => ({
      id: 42,
      ...row,
    }));
    const service = new GenerateApiKey(
      {
        getTenant: jest.fn().mockResolvedValue({ id: 7 }),
        getSystemUser: jest.fn().mockResolvedValue({ id: 3 }),
      } as any,
      { query: () => ({ insert }) } as any,
    );

    const created = await service.generate('QuickBooks import');

    expect(created.id).toBe(42);
    expect(created.key.startsWith('bc_')).toBe(true);
    const insertedRow = insert.mock.calls[0][0];
    expect(insertedRow.key).toBe(hashApiKey(created.key));
    expect(insertedRow.key).not.toBe(created.key);
  });

  it('authorizes by hashed key and requires an active tenant and membership', async () => {
    const findApiKey = jest.fn();
    const findTenant = jest.fn();
    const findMembership = jest.fn();
    const clsSet = jest.fn();

    const service = new AuthApiKeyAuthorizeService(
      { set: clsSet } as any,
      { query: () => ({ findOne: findApiKey }) } as any,
      { query: () => ({ findById: findTenant }) } as any,
      { query: () => ({ findOne: findMembership }) } as any,
    );

    const rawKey = 'bc_test_key_value';
    findApiKey.mockResolvedValue({
      key: hashApiKey(rawKey),
      revoked: false,
      userId: 3,
      tenantId: 7,
    });
    findTenant.mockResolvedValue({
      id: 7,
      organizationId: 'org_1',
      isActive: true,
    });
    findMembership.mockResolvedValue({ userId: 3, tenantId: 7 });

    await expect(service.authorize(rawKey)).resolves.toBe(true);
    expect(findApiKey).toHaveBeenCalledWith({ key: hashApiKey(rawKey) });
    expect(clsSet).toHaveBeenCalledWith('organizationId', 'org_1');
    expect(clsSet).toHaveBeenCalledWith('userId', 3);

    findTenant.mockResolvedValue({
      id: 7,
      organizationId: 'org_1',
      isActive: false,
    });
    await expect(service.authorize(rawKey)).resolves.toBe(false);

    findTenant.mockResolvedValue({
      id: 7,
      organizationId: 'org_1',
      isActive: true,
    });
    findMembership.mockResolvedValue(null);
    await expect(service.authorize(rawKey)).resolves.toBe(false);
  });

  it('excludes the key column and tenantId in GetApiKeysTransformer', () => {
    const transformer = new GetApiKeysTransformer();
    const output = transformer.work({
      id: 1,
      name: 'CLI',
      key: 'a'.repeat(64),
      tenantId: 7,
    });

    expect(output).not.toHaveProperty('key');
    expect(output).not.toHaveProperty('tenantId');
    expect(output.token).toBe('aaaaaaaa...');
  });
});
