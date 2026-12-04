export interface KeyedCache<T, Key = number> {
  inputs: unknown[];
  entries: Map<Key, T>;
}

export function keyedCache<T, Key = number>(): KeyedCache<T, Key> {
  return { inputs: [], entries: new Map() };
}

function hasSameInputs<T, Key>(cache: KeyedCache<T, Key>, inputs: unknown[]): boolean {
  return inputs.length === cache.inputs.length && inputs.every(function isUnchanged(input, position) {
    return input === cache.inputs[position];
  });
}

export function entriesFor<T, Key>(cache: KeyedCache<T, Key>, inputs: unknown[]): Map<Key, T> {
  if (!hasSameInputs(cache, inputs)) {
    cache.inputs = inputs;
    cache.entries = new Map();
  }
  return cache.entries;
}

export function forgetEntries<T, Key>(cache: KeyedCache<T, Key>): void {
  cache.inputs = [];
  cache.entries = new Map();
}
