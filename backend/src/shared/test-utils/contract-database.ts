// The contract suites truncate fixtures. Validate both connection sources before loading the app.
export function contractDatabase(env: NodeJS.ProcessEnv) {
  function reject(): never {
    throw new Error(
      'Contract tests require one explicitly configured disposable loopback test database.',
    );
  }

  let parsed: URL | undefined;
  if (env.DATABASE_URL) {
    try {
      parsed = new URL(env.DATABASE_URL);
    } catch {
      return reject();
    }
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || parsed.search || parsed.hash) {
      return reject();
    }
  }

  function setting(value: string | undefined, fromUrl?: string): string {
    if (value !== undefined && fromUrl !== undefined && value !== fromUrl) return reject();
    return value || fromUrl || reject();
  }

  const host = setting(env.DB_HOST, parsed?.hostname);
  const port = Number(setting(env.DB_PORT, parsed ? parsed.port || '5432' : undefined));
  const database = setting(env.DB_NAME, parsed?.pathname.slice(1));
  const user = setting(env.DB_USER, parsed ? decodeURIComponent(parsed.username) : undefined);
  const password = setting(
    env.DB_PASSWORD,
    parsed ? decodeURIComponent(parsed.password) : undefined,
  );
  if (
    env.NODE_ENV !== 'test' ||
    !['127.0.0.1', 'localhost'].includes(host) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !/^(?:[a-z][a-z0-9_]*_test|test_[a-z0-9_]+|mc6_(?:ci|verify|auth|catalog|order|identity))$/.test(
      database,
    )
  )
    return reject();

  return { host, port, user, password, database };
}
