import { randomBytes } from 'node:crypto';
import { contractDatabase } from './contract-database';

const safe = {
  NODE_ENV: 'test',
  DB_HOST: '127.0.0.1',
  DB_PORT: '5432',
  DB_NAME: 'catalog_test',
  DB_USER: 'runner',
  DB_PASSWORD: randomBytes(24).toString('hex'),
};

describe('contract database safety before any fixture reset', () => {
  it('accepts a disposable database on loopback', () => {
    expect(contractDatabase(safe).database).toBe('catalog_test');
  });

  it.each([
    ['production mode', { NODE_ENV: 'production' }],
    ['application database', { DB_NAME: 'app_db' }],
    ['browser acceptance database', { DB_NAME: 'mc6_e2e' }],
    ['remote host', { DB_HOST: 'example.invalid' }],
    ['empty port', { DB_PORT: '' }],
    ['missing password', { DB_PASSWORD: '' }],
    ['conflicting URL', { DATABASE_URL: 'postgresql://localhost/app_db' }],
    ['host override', { DATABASE_URL: 'postgresql://localhost/catalog_test?host=example.invalid' }],
  ] as const)('refuses %s', (_reason, overrides) => {
    expect(() => contractDatabase({ ...safe, ...overrides })).toThrow(/disposable/);
  });
});
