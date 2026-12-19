const test = require("node:test");
const assert = require("node:assert");
const { badgesFor } = require("../app.js");

test("no notes earns nothing", () => {
  assert.ok(badgesFor([]).every((b) => !b.earned));
});
test("first emergency note earns two badges", () => {
  const b = badgesFor([{ emergency: true, created_at: "2026-12-19T00:00:00Z" }]);
  assert.equal(b.find((x) => x.name === "First Note").earned, true);
  assert.equal(b.find((x) => x.name === "Emergency Ready").earned, true);
});
test("premium badges never auto-earn", () => {
  const notes = Array.from({ length: 60 }, (_, i) => ({
    emergency: true,
    created_at: "2026-12-" + String(1 + (i % 9)).padStart(2, "0") + "T00:00:00Z",
  }));
  const b = badgesFor(notes);
  assert.ok(b.filter((x) => x.tier === "premium").every((x) => !x.earned));
  assert.equal(b.find((x) => x.name === "Note Keeper II").earned, true);
});
