# Viet Tone Check

A customer types **dua**. Does the order need coconut (dừa), melon (dưa) or pineapple (dứa)? A perfectly valid Knolo receipt can cover all three. The shop assistant should ask a question before suggesting a product.

This offline example uses a fictional 17-item Vietnamese grocery catalog. Try **sua** for milk versus jellyfish, or **da** for a case where plain ASCII is itself a valid catalog label. The examples are single-word shop labels, not a general Vietnamese dictionary. No orders are placed.

## Try it

Use Node 24 and npm in the repository root. Only dependency installation needs a connection.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run lookup -- dua dừa dưa dứa da đá dau dầu
```

| Input | Expected decision |
| --- | --- |
| dua | Ask “Bạn muốn chọn mặt hàng nào?” with all three options |
| DỨA or its decomposed Unicode form | Suggest VN103, pineapple |
| dùa | Ask again. Accents alone do not make it a catalog label. |
| da | Ask even though da is a label. A keyboard without đ can also produce da for đá. |
| đá | Suggest VN901, ice. Never return an item from the longer dau group. |
| xyz | Unlisted |

Use only synthetic inputs. The MCP audit directory under each local `run-*` contains reversible search keys. The keys are not anonymization.

## What the receipt proves

Each group is one chunk. The client folds marks and maps đ to d for retrieval only. It uses a fixed prefix, UTF-8 hex and a non-hex terminator. In an initial test without the terminator, the key for da matched both da and dau in the pinned MCP version. The terminator also makes short words like bò searchable. The selector reads the returned excerpt, never a first-hit ranking or an external product lookup. It refuses ambiguous hits, missing end markers and duplicate IDs. NFC comparison preserves tone distinctions.

The [receipt](proof/receipt.json) records the common lookup for dua, dừa, dưa and dứa. It binds the retrieved object to the image. It cannot certify which of those inputs the shopper typed or which item they meant. The decision is a separate, tested application rule. An agent should present the choices and wait for confirmation.

```sh
npx --no-install knolo receipt verify proof/receipt.json --pack proof/skills.v5
npx --no-install knolo receipt cite proof/receipt.json --pack proof/skills.v5
```

[Pin](proof/pins.json) · [Verification output](proof/verify.json) · [Citation output](proof/cite.json)

- SHA-256: `555d1346edd678f39cf9b38da467b54a5a12a75f7c424efb40a90d1752fbd151`
- stateRoot: `sha256-4adf4f3f36d17d5794e71a5da94136e4e0f99d57335a3dafac5941584d877bf7`

## Rebuild and test

Run `node build.mjs` to generate a separate image from products.json. Pass the printed folder to `node smoke.mjs <folder>` to test and create new evidence there. Build times and receipt IDs can differ. The default test uses the shipped image, rechecks its digest and saved verify/cite outputs, and exports a new receipt over MCP stdio. It runs 51 spelling checks and nine folded group checks plus negative cases, including a modified receipt query that must fail verification.

To adapt this example, use unique VN plus three-digit IDs and one Vietnamese word per item. Keep each group within one excerpt. If a group grows too large, split the catalog using a second customer choice instead of silently cutting the list.

Built with OpenAI Codex. Original synthetic fixtures and example code under [Apache-2.0](LICENSE). Based on the Knolo [pack workflow](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [receipt guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md).
