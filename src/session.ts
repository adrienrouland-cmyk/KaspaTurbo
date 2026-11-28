import { mkdirSync, lstatSync, readFileSync, writeFileSync } from "node:fs";

export function bindSession(path: string, id: string) {
  writeFileSync(path, id + "\n", { flag: "wx", mode: 0o600 });
}
export function readSession(path: string) {
  const meta = lstatSync(path);
  if (!meta.isFile() || meta.mode & 0o077 || meta.size > 100)
    throw Error("Expected a private session file.");
  const value = readFileSync(path, "utf8").trim();
  if (!/^[0-9a-f-]{36}$/.test(value)) throw Error("Invalid session.");
  return value;
}

export function bindChildSession(
  rootFile: string,
  name: string,
  child: string,
) {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(name)) throw Error("Invalid child name.");
  const folder = rootFile + ".children";
  mkdirSync(folder, { mode: 0o700, recursive: true });
  const path = folder + "/" + name + ".session";
  try {
    bindSession(path, child);
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code !== "EEXIST" ||
      readSession(path) !== child
    )
      throw error;
  }
}
