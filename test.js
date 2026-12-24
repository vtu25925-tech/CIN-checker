const assert = require("assert");
const { check, checkAll } = require("./cin.js");
const t = (s) => check(s, 2026);
let n = 0;
const test = (name, fn) => { fn(); n++; };

test("listed public company", () => {
  const r = t("L17110MH1973PLC019786");
  assert(r.valid);
  assert.deepStrictEqual(
    [r.kind, r.fields.listing, r.fields.state, r.fields.year, r.fields.type],
    ["Company", "Listed", "Maharashtra", "1973", "Public limited company"]);
});
test("LLPIN", () => { const r = t("AAA-1234"); assert(r.valid); assert.strictEqual(r.kind, "LLP"); assert.strictEqual(r.notes.length, 0); });
test("LLPIN without hyphen", () => assert.strictEqual(t("aaa1234").value, "AAA-1234"));
test("messy paste", () => assert(t('  1. "l17110 mh1973 plc019786",').valid));
test("letter O for zero", () => {
  const r = t("L17110MH1973PLCO19786");
  assert(!r.valid);
  assert(r.errors[0].includes("Character 16"));
  assert.strictEqual(r.suggestion, "L17110MH1973PLC019786");
});
test("short", () => assert(t("L17110MH1973PLC01978").errors[0].includes("1 missing")));
test("long", () => assert(t("L17110MH1973PLC0197861").errors[0].includes("1 extra")));
test("bad listing letter", () => assert(!t("X17110MH1973PLC019786").valid));
test("bad state", () => assert(!t("L17110XX1973PLC019786").valid));
test("bad type", () => assert(!t("L17110MH1973ABC019786").valid));
test("future year", () => assert(!t("L17110MH2027PLC019786").valid));
test("zero number", () => assert(!t("L17110MH1973PLC000000").valid));
test("new 2026 code", () => assert.strictEqual(t("U62011UW2026PTC200001").fields.state, "Uttar Pradesh"));
test("GSTIN", () => assert(t("27AAACR5055K1Z7").errors[0].includes("GSTIN")));
test("PAN", () => assert(t("AAACR5055K").errors[0].includes("PAN")));
test("garbage", () => { for (const s of ["hello", "???", "<script>", "12345678"]) assert(!t(s).valid, s); });
test("duplicates and two per line", () => {
  const r = checkAll("AAA-1234, AAB-1234\n\naaa1234", 2026);
  assert.strictEqual(r.length, 3);
  assert.strictEqual(r[2].duplicateOf, 1);
});
test("very long list", () => assert.strictEqual(checkAll("AAA-1234\n".repeat(10000), 2026).length, 10000));

console.log(n + " tests passed");
