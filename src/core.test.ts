import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parse,
  change,
  bind,
  bindings,
  invalid,
  profile,
  updateProfile,
  build,
} from "./core";
test("quoted values, comments, combined commands", () => {
  const s =
    '// cfg\r\nalias "url" "https://x;y"; sensitivity 2 // old\r\nunknown "v"';
  assert.equal(parse(s).length, 3);
  assert.equal(
    change(s, "sensitivity", "1.25"),
    s.replace("sensitivity 2", 'sensitivity "1.25"'),
  );
});
test("bind serialization and reset", () => {
  const s = bind("", "MOUSE4", "slot8");
  assert.equal(s.trim(), 'bind "mouse4" "slot8"');
  assert.deepEqual(bindings(bind(s, "mouse4", "")), {});
  assert.throws(() => bind("", "a", "slot1;slot2"));
});
test("duplicate detection is case insensitive, comments survive", () => {
  const s = 'bind "Q" "slot1" // msg\nbind q slot8';
  assert.equal(bindings(s).q.length, 2);
  const next = bind(s, "q", "slot2");
  assert.deepEqual(bindings(next).q, ["slot2"]);
  assert.match(next, /\/\/ msg/);
});
test("validation", () => {
  assert.deepEqual(
    invalid(
      "sensitivity 0; volume 2; cl_crosshairdot true; cl_radar_scale NaN;custom 55",
    ),
    ["sensitivity", "volume", "cl_radar_scale"],
  );
  assert.equal(
    invalid(build({ volume: 0.8, cl_crosshair_length: 5 })).length,
    0,
  );
});
test("save and restore isolated profiles", () => {
  const all = [profile("A"), profile("B")];
  const saved = JSON.parse(
    JSON.stringify(updateProfile(all, 1, { cfg: "volume 1", ac: true })),
  );
  assert.deepEqual(saved[0], all[0]);
  assert.equal(saved[1].cfg, "volume 1");
  assert.equal(saved[1].ac, true);
  assert.equal(all[1].cfg, "");
});
import { fromUser, restoreBinds } from "./core";
import { contrast, look, hex, rgb, palette } from "./theme";
import { migrate } from "./store";
test("VCFG extracts supported scalar data and excludes unknown sections", () => {
  const cfg = fromUser({
    "cs2_user_keys_0_slot0.vcfg": '"MOUSE4" "slot8"\n"F" "exec other.cfg"',
    "cs2_user_convars_0_slot0.vcfg":
      '"volume" "0.5"\n"unknown" "2"\n"sensitivity" "99"',
  });
  assert.equal(bindings(cfg).mouse4[0], "slot8");
  assert.equal(parse(cfg).length, 2);
});
test("buy editor accepts only buy lists", () => {
  assert.equal(
    bindings(bind("", "f4", "buy vest;buy smokegrenade")).f4[0],
    "buy vest;buy smokegrenade",
  );
  assert.throws(() => bind("", "f4", "buy vest;+jump"));
});
test("reset binds keeps other profile changes", () => {
  const cfg = restoreBinds('bind "q" "slot2"\nvolume 0.4', 'bind "q" "slot1"');
  assert.equal(bindings(cfg).q[0], "slot1");
  assert.match(cfg, /volume 0.4/);
});
test("migration keeps Alpha profile, accent and close preference", () => {
  const data = migrate({
    close: true,
    profiles: [profile("Игрок", "volume 0.6")],
    color: "#fcaadd",
  });
  assert.equal(data.profiles[0].original, "volume 0.6");
  assert.equal(data.after, 3);
  assert.equal(data.color, "#fcaadd");
});
test("Cherry themes, RGB and theme round trip", () => {
  for (const theme of [5, 6]) {
    const color = palette(theme)[4];
    assert.equal(hex(rgb(color)), color.toLowerCase());
    const custom = look({ theme, color, background: "#ffeedd", shadow: 40 });
    assert.deepEqual(look(JSON.parse(JSON.stringify(custom))), custom);
  }
  assert.equal(contrast("#ffffff"), "#101015");
  assert.equal(look({ theme: 55, color: "url(x)", scale: 300 }).theme, 0);
});
