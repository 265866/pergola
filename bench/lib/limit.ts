/**
 * Runs so many jobs at a time, and gives what they return in their order. After a failure it begins no other, and ends
 * once those that run have ended, so that nobody takes away what they still work with.
 */
export async function limit<Result>(
  most: number,
  jobs: readonly (() => Promise<Result>)[],
): Promise<Result[]> {
  const results: Result[] = [];
  let next = 0;
  let failed = false;
  const work = async () => {
    while (!failed && next < jobs.length) {
      const index = next;
      next += 1;
      try {
        results[index] = await (jobs[index] as () => Promise<Result>)();
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  const ends = await Promise.allSettled(Array.from({ length: most }, work));
  for (const end of ends) if (end.status === "rejected") throw end.reason;
  return results;
}
