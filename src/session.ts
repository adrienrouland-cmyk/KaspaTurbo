import { lstatSync, readFileSync, writeFileSync } from "node:fs";

export function bindSession(path:string,id:string) {
  writeFileSync(path,id+"\n",{flag:"wx",mode:0o600});
}
export function readSession(path:string) {
  const meta = lstatSync(path);
  if (!meta.isFile() || meta.mode & 0o077 || meta.size > 100)
    throw Error("Expected a private session file.");
  const value = readFileSync(path,"utf8").trim();
  if (!/^[0-9a-f-]{36}$/.test(value)) throw Error("Invalid session.");
  return value;
}

