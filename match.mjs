// Search may lose distinctions. Selection may not.
export const canonical = (s) => s.trim().toLowerCase().normalize("NFC");
export const fold = (s) =>
  canonical(s).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
export function key(s) {
  const letters = fold(s);
  if (!/^[a-z]{1,24}$/.test(letters))
    throw Error("Expected a single catalog word");
  return "vnlookup" + Buffer.from(letters).toString("hex") + "z";
}
export function decide(input, hits) {
  if (!hits.length) return { action: "unlisted" };
  const fail = { action: "check-index" };
  if (hits.length !== 1 || hits[0].match !== "all") return fail;
  const lines = hits[0].excerpt.trim().split("\n").slice(3);
  if (lines.shift() !== key(input) || lines.pop() !== "END" || !lines.length)
    return fail;
  const rows = lines.map((line) => line.split(" | "));
  if (
    rows.some(
      (row) =>
        row.length !== 3 ||
        !/^VN\d{3}$/.test(row[0]) ||
        !row[2] ||
        fold(row[1]) !== fold(input),
    )
  )
    return fail;
  const options = rows.map(([id, name, en]) => ({ id, name, en }));
  if (
    new Set(options.map((o) => o.id)).size !== rows.length ||
    new Set(options.map((o) => canonical(o.name))).size !== rows.length
  )
    return fail;
  const exact = options.find((o) => canonical(o.name) === canonical(input));
  // Even 'da' is a valid word, but a keyboard without đ can produce it for đá.
  if (exact && (canonical(input) !== fold(input) || rows.length === 1))
    return { action: "suggest", item: exact };
  return {
    action: "clarify",
    question: "Bạn muốn chọn mặt hàng nào?",
    options,
  };
}
