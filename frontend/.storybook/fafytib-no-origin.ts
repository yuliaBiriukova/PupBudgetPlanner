// The design canvas draws a prototype in a page with no web origin (I-055), where reading `document.cookie` or
// `localStorage` throws: the API client reads the antiforgery cookie on every request, and Mantine and i18n keep
// settings in localStorage. Imported first by the stage, before any of the app's code, this gives such a page an
// empty cookie and a storage in memory. An http page (Storybook, the app) keeps its own.

function denied(read: () => unknown): boolean {
  try {
    read();
    return false;
  } catch {
    return true;
  }
}

class MemoryStorage implements Storage {
  private readonly items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

if (denied(() => document.cookie)) {
  Object.defineProperty(document, 'cookie', {
    configurable: true,
    get: () => '',
    set: () => undefined,
  });
}
for (const name of ['localStorage', 'sessionStorage'] as const) {
  if (denied(() => window[name])) {
    Object.defineProperty(window, name, { configurable: true, value: new MemoryStorage() });
  }
}
