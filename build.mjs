import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { fold, key } from "./match.mjs";
const root = mkdtempSync(resolve("build-"));
const box = root + "/box";
const rows = JSON.parse(readFileSync("products.json", "utf8"));
for (const [group, items] of Object.entries(
  Object.groupBy(rows, (r) => fold(r[1])),
)) {
  const dir = root + "/catalog/" + group;
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    dir + "/SKILL.md",
    [key(group), ...items.map((r) => r.join(" | ")), "END", ""].join("\n"),
  );
}
const cfg = {
  output: box,
  grokHome: root + "/empty",
  agents: ["box"],
  scopes: {
    skills: { roots: [root + "/catalog"] },
    memory: { roots: [] },
    transcripts: { roots: [] },
    files: { roots: [] },
  },
};
writeFileSync(root + "/box.json", JSON.stringify(cfg));
execFileSync(
  process.execPath,
  [
    "node_modules/@knolo/box/bin/knolo-box.mjs",
    "build",
    "--config",
    root + "/box.json",
  ],
  { env: { ...process.env, HOME: root } },
);
for (const name of ["skills.v5", "policy.json", "pins.json"])
  copyFileSync(box + "/" + name, root + "/" + name);
console.log(root);
