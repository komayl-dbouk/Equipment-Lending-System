import { execFileSync } from 'node:child_process';

/** Only test-owned fixtures use this transport; expected SQL/state oracles stay in each test. */
export function sql(query: string): string {
  const database = process.env.ELS_REAL_DB_NAME ?? 'els_pr32_browser';
  const user = process.env.ELS_REAL_DB_USER!;
  if (process.env.ELS_REAL_PSQL) {
    return execFileSync(process.env.ELS_REAL_PSQL, ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1',
      '-p', process.env.ELS_REAL_DB_PORT ?? '15432', '-U', user, '-d', database, '-At', '-c', query],
    { encoding: 'utf8', env: { ...process.env, PGPASSWORD: process.env.ELS_REAL_DB_PASSWORD, PGCONNECT_TIMEOUT: '5' } }).trim();
  }
  return execFileSync('docker', ['exec', process.env.ELS_REAL_DB_CONTAINER!, 'psql', '-q', '-v', 'ON_ERROR_STOP=1',
    '-U', user, '-d', database, '-At', '-c', query], { encoding: 'utf8' }).trim();
}
