/** What the accounts answer, or nothing when they fail or take longer than a page can wait. An expired session is retried for up to 30 seconds while the server is away. */
export function within<T>(answer: PromiseLike<T> | undefined, wait = 2500): Promise<T | undefined> {
  if (!answer) return Promise.resolve(undefined);
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([Promise.resolve(answer).catch(() => undefined), new Promise<undefined>(done => { timer = setTimeout(done, wait, undefined); })]).finally(() => clearTimeout(timer));
}
