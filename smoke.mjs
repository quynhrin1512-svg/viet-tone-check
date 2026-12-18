import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { decide, key, fold } from "./match.mjs";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const lookup = process.argv[2] === "--lookup";
const dir = resolve(lookup ? "proof" : process.argv[2] || "proof");
const fresh = process.argv[2] !== undefined;
const pack = dir + "/skills.v5",
  pin = read(dir + "/pins.json").scopes.skills;
assert.equal(
  createHash("sha256").update(readFileSync(pack)).digest("hex"),
  pin.sha256,
);
const work = mkdtempSync(resolve("run-"));
const cfg = work + "/config.json",
  auditDir = work + "/audit";
writeFileSync(
  cfg,
  JSON.stringify({
    agentId: "box",
    auditDir,
    mounts: [
      {
        id: "skills",
        path: pack,
        policyPath: dir + "/policy.json",
        agents: ["box"],
        principal: "box:reader",
        sha256: pin.sha256,
        stateRoot: pin.stateRoot,
      },
    ],
  }),
);
const cli = (...args) =>
  execFileSync(
    process.execPath,
    ["node_modules/@knolo/cli/bin/knolo.mjs", "receipt", ...args],
    { encoding: "utf8", stdio: "pipe" },
  );
const c = new Client({ name: "tone", version: "1.0.0" });
await c.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: ["node_modules/@knolo/mcp/bin/knolo-mcp.mjs", "--config", cfg],
  }),
);
try {
  const query = async (s) => {
    const response = await c.callTool({
      name: "knolo_search",
      arguments: { query: key(s) },
    });
    assert(!response.isError, JSON.stringify(response.content));
    const { hits, receipts } = response.structuredContent;
    assert.equal(receipts[0].stateRoot, pin.stateRoot);
    return { hits, receipt: receipts[0], decision: decide(s, hits) };
  };
  if (lookup) {
    if (!process.argv[3]) throw Error("Usage: npm run lookup -- dứa");
    for (const word of process.argv.slice(3)) {
      const { decision, receipt } = await query(word);
      console.log(
        JSON.stringify(
          { word, decision, receiptId: receipt.receiptId },
          null,
          2,
        ),
      );
    }
  } else {
    const data = read("products.json");
    let checks = 0;
    for (const [id, name] of data) {
      for (const s of [
        name,
        " " + name.toUpperCase() + " ",
        name.normalize("NFD"),
      ]) {
        const { decision: d } = await query(s);
        if (name === "da") assert.equal(d.action, "clarify");
        else assert.equal(d.item?.id, id, JSON.stringify(d));
        checks++;
      }
    }
    for (const word of new Set(data.map((row) => fold(row[1])))) {
      const { decision: d } = await query(word);
      assert.equal(d.action, "clarify");
      assert.deepEqual(
        d.options.map((o) => o.id),
        data.filter((r) => fold(r[1]) === word).map((r) => r[0]),
      );
      checks++;
    }
    console.log(checks, "catalog checks passed");
    const example = await query("dua");
    for (const s of ["dua", "dừa", "dưa", "dứa", "dùa"])
      console.log(s, JSON.stringify(decide(s, example.hits)));
    assert.equal(decide("dùa", example.hits).action, "clarify");
    assert.equal((await query("xyz")).decision.action, "unlisted");
    assert.throws(() => key("dua OR dau"));
    const h = example.hits[0];
    for (const hits of [
      [h, h],
      [{ ...h, match: "partial" }],
      [{ ...h, excerpt: h.excerpt.slice(0, -4) }],
      [{ ...h, excerpt: h.excerpt.replace("VN102", "VN101") }],
      (await query("bo")).hits,
    ])
      assert.equal(decide("dua", hits).action, "check-index");
    const bundle = work + "/fresh.json";
    cli("export", example.receipt.receiptId, "--config", cfg, "--out", bundle);
    function verify(file) {
      const v = cli("verify", file, "--pack", pack),
        citation = cli("cite", file, "--pack", pack);
      const report = JSON.parse(v);
      assert.equal(report.ok, true);
      assert.equal(report.integrity, "record-and-replay");
      assert.equal(report.stateRoot, pin.stateRoot);
      assert.equal(JSON.parse(citation).pack.byteSha256, pin.sha256);
      assert.equal(read(file).receipt.query, key("dua"));
      return [v, citation];
    }
    const [v, citation] = verify(bundle);
    if (fresh) {
      writeFileSync(dir + "/receipt.json", readFileSync(bundle));
      writeFileSync(dir + "/verify.json", v);
      writeFileSync(dir + "/cite.json", citation);
    } else {
      const [savedV, savedC] = verify(dir + "/receipt.json");
      assert.deepEqual(JSON.parse(savedV), read(dir + "/verify.json"));
      assert.deepEqual(JSON.parse(savedC), read(dir + "/cite.json"));
    }
    const bad = read(bundle);
    bad.receipt.query = key("bo");
    writeFileSync(work + "/edited.json", JSON.stringify(bad));
    assert.throws(
      () => cli("verify", work + "/edited.json", "--pack", pack),
      (e) => e.status > 0,
    );
    console.log("Verified and cited. Edited query rejected.");
  }
} finally {
  await c.close();
}
