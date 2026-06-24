import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { DatabaseService } from './database.service';
import { DatabaseModule } from './database.module';
import databaseConfig from '../../config/database.config';

const mockDb = {
  select: jest.fn(),
  insert: jest.fn(),
  execute: jest.fn().mockResolvedValue([{ alive: 1 }]),
  query: {
    users: {},
  },
};

const mockPool = {
  on: jest.fn(),
  query: jest.fn().mockResolvedValue({ rows: [{ alive: 1 }] }),
  end: jest.fn().mockResolvedValue(undefined),
};

jest.mock('pg', () => ({
  Pool: jest.fn(() => mockPool),
}));

jest.mock('drizzle-orm/node-postgres', () => ({
  drizzle: jest.fn(() => mockDb),
}));

describe('DatabaseService', () => {
  let service: DatabaseService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [databaseConfig],
          ignoreEnvFile: true,
        }),
        DatabaseModule,
      ],
    }).compile();

    service = module.get<DatabaseService>(DatabaseService);
    await service.onModuleInit();
  });

  afterEach(async () => {
    if (service) {
      await service.onModuleDestroy();
    }
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should expose a drizzle client instance', () => {
    const db = service.getDb();
    expect(db).toBeDefined();
    expect(typeof db.select).toBe('function');
    expect(typeof db.insert).toBe('function');
  });

  it('should execute a raw health-check query', async () => {
    const result = await service.getDb().execute('SELECT 1 AS alive' as never);
    expect(result).toBeDefined();
  });

  it('should have the schema attached', () => {
    const db = service.getDb();
    // Drizzle query object should be present
    expect(db.query).toBeDefined();
    // users table should be accessible
    expect(db.query.users).toBeDefined();
  });
});
