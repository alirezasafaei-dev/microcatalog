import { randomBytes } from 'node:crypto';
import { contractDatabase } from './src/shared/test-utils/contract-database';

const db = contractDatabase(process.env);
Object.assign(process.env, {
  DB_HOST: db.host,
  DB_PORT: String(db.port),
  DB_NAME: db.database,
  DB_USER: db.user,
  DB_PASSWORD: db.password,
  DB_SSL: 'false',
  JWT_SECRET: randomBytes(48).toString('hex'),
  STORAGE_PROVIDER: 'local',
  SMS_PROVIDER: 'console',
  PAYMENT_PROVIDER_DEFAULT: 'mock',
});
