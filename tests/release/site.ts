import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { LaunchOptions } from "playwright-core";
import { HANDLE_DATABASE_NAME, HANDLE_DATABASE_VERSION, HANDLE_STORE_NAME, WOW_FOLDER_KEY } from "../../web/src/wow-folder.ts";

export interface FolderSeed {
  made: Record<string, string>;
  fromFolder: string[];
  database: string;
  version: number;
  store: string;
  key: string;
}

export type ExtraFile = (pathname: string) => string | null;

const CONTENT_TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const SEED_PREFIX = "/seed/";

export function isInside(child: string, parent: string): boolean {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function servedFile(siteDirectory: string, pathname: string, extraFile: ExtraFile): string | null {
  if (pathname.startsWith(SEED_PREFIX)) {
    return extraFile(pathname.slice(SEED_PREFIX.length));
  }
  let requested = pathname;
  if (pathname.endsWith("/")) {
    requested = pathname + "index.html";
  }
  const file = path.join(siteDirectory, requested);
  if (!isInside(file, siteDirectory)) {
    return null;
  }
  return file;
}

function noExtraFiles(): null {
  return null;
}

export function startServer(siteDirectory: string, extraFile: ExtraFile = noExtraFiles): Promise<Server> {
  async function serveFile(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    const file = servedFile(siteDirectory, pathname, extraFile);
    if (file === null) {
      response.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(file);
      response.writeHead(200, { "Content-Type": CONTENT_TYPES[path.extname(file)] || "application/octet-stream" }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  }
  return new Promise(function listen(resolve) {
    const server = createServer(serveFile);
    server.listen(0, "127.0.0.1", function ready() {
      resolve(server);
    });
  });
}

export function originOf(server: Server): string {
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the server has no port");
  }
  return "http://127.0.0.1:" + address.port;
}

export function folderSeed(made: Record<string, string>, fromFolder: string[]): FolderSeed {
  return { made: made, fromFolder: fromFolder, database: HANDLE_DATABASE_NAME, version: HANDLE_DATABASE_VERSION, store: HANDLE_STORE_NAME, key: WOW_FOLDER_KEY };
}

export async function seedWowFolder(seed: FolderSeed): Promise<void> {
  const opfs = await navigator.storage.getDirectory();
  const root = await opfs.getDirectoryHandle("World of Warcraft", { create: true });
  async function put(filePath: string, body: Blob | string): Promise<void> {
    const parts = filePath.split("/");
    let directory = root;
    for (const part of parts.slice(0, -1)) {
      directory = await directory.getDirectoryHandle(part, { create: true });
    }
    const writable = await (await directory.getFileHandle(parts[parts.length - 1], { create: true })).createWritable();
    await writable.write(body);
    await writable.close();
  }
  for (const filePath of Object.keys(seed.made)) {
    await put(filePath, seed.made[filePath]);
  }
  for (const filePath of seed.fromFolder) {
    const answer = await fetch("/seed/" + filePath);
    if (answer.ok) {
      await put(filePath, await answer.blob());
    }
  }
  await new Promise(function storeHandle(resolve, reject) {
    const request = indexedDB.open(seed.database, seed.version);
    request.onupgradeneeded = function createStore() {
      request.result.createObjectStore(seed.store);
    };
    request.onsuccess = function opened() {
      const transaction = request.result.transaction(seed.store, "readwrite");
      transaction.objectStore(seed.store).put(root, seed.key);
      transaction.oncomplete = resolve;
      transaction.onerror = reject;
    };
    request.onerror = reject;
  });
}

export function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message.split("\n")[0];
  }
  return String(error);
}

export function launchOptions(): LaunchOptions {
  if (process.env.CHROME) {
    return { executablePath: process.env.CHROME };
  }
  return { channel: "chrome" };
}
