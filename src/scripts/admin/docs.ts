// the notes the worker keeps for the admin, loaded once: each one is a json
// value with the version it was loaded at
import { loadDocs, saveDoc } from './api';

const have = new Map<string, { value: unknown; updated: string }>();
let queue: Promise<unknown> = Promise.resolve();

export async function fetchDocs() {
  for (const d of await loadDocs()) have.set(d.name, { value: JSON.parse(d.text), updated: d.updated });
}
export const doc = <T>(name: string, empty: T): T => (have.has(name) ? (have.get(name)!.value as T) : empty);

// one save at a time: each needs the version the last one made
export function putDoc(name: string, value: unknown): Promise<void> {
  const text = JSON.stringify(value);
  const job = queue.then(async () => {
    const updated = await saveDoc(name, text, have.get(name)?.updated ?? null);
    have.set(name, { value: JSON.parse(text), updated });
  });
  queue = job.catch(() => {});
  return job;
}
