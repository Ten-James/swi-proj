// C10: one shared guard so the operations script and the lock holder agree on
// which database is safe to write to and lock.

/**
 * Accepts `file:<path>[?query]` or a bare path. Returns the path and file name
 * when the file name contains "test" as a separate word (`c10-test.db`,
 * `test.db`), otherwise null. `latest.db` or `contest.db` do not pass.
 * @param {string | undefined} urlOrPath
 * @returns {{ path: string, file: string } | null}
 */
export function testDatabase(urlOrPath) {
  const path = (urlOrPath ?? "").replace(/^file:/, "").split("?")[0];
  const file = path.split(/[\\/]/).at(-1) ?? "";
  return /(^|[^a-z0-9])test([^a-z0-9]|$)/i.test(file) ? { path, file } : null;
}
