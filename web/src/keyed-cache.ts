export interface KeyedCache<T> {
  inputs: unknown[];
  entries: Map<number, T>;
}

export function keyedCache<T>(): KeyedCache<T> {
  return { inputs: [], entries: new Map() };
}

function hasSameInputs(cache: KeyedCache<unknown>, inputs: unknown[]): boolean {
  return inputs.length === cache.inputs.length && inputs.every(function isUnchanged(input, position) {
    return input === cache.inputs[position];
  });
}

export function entriesFor<T>(cache: KeyedCache<T>, inputs: unknown[]): Map<number, T> {
  if (!hasSameInputs(cache, inputs)) {
    cache.inputs = inputs;
    cache.entries = new Map();
  }
  return cache.entries;
}

export function forgetEntries<T>(cache: KeyedCache<T>): void {
  cache.inputs = [];
  cache.entries = new Map();
}
