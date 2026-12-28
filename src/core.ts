export type Profile = {
  original?: string;
  previousSight?: string;
  name: string;
  cfg: string;
  mode: number;
  ac: boolean;
  options: string;
};
export const profile = (name = "Default", cfg = ""): Profile => ({
  name,
  cfg,
  original: cfg,
  mode: 0,
  ac: false,
  options: "",
});
export function updateProfile(
  all: Profile[],
  index: number,
  patch: Partial<Profile>,
) {
  return all.map((p, i) => (i === index ? { ...p, ...patch } : p));
}
// Preserve byte offsets for untouched commands including inline comments.
export function parse(s: string) {
  const rows: { key: string; value: string; start: number; end: number }[] = [];
  let from = 0,
    quote = false;
  for (let i = 0; i <= s.length; i++) {
    const c = s[i],
      comment = !quote && s.startsWith("//", i);
    if (c === '"' && s[i - 1] !== "\\") quote = !quote;
    if (i === s.length || comment || c === "\n" || (!quote && c === ";")) {
      const part = s.slice(from, i),
        line = part.trim();
      const tokens = Array.from(
        line.matchAll(/"((?:\\.|[^"\\])*)"|[^\s"]+/g),
        (m) => m[1] ?? m[0],
      );
      if (tokens.length) {
        let key = tokens.shift()!.toLowerCase();
        if (key === "bind" || key === "unbind")
          key += " " + (tokens.shift() || "").toLowerCase();
        const start = from + part.indexOf(line);
        rows.push({
          key,
          value: tokens.join(" "),
          start,
          end: start + line.length,
        });
      }
      if (comment) {
        i = s.indexOf("\n", i);
        if (i < 0) break;
      }
      from = i + 1;
      quote = false;
    }
  }
  return rows;
}
export function change(s: string, key: string, v: string) {
  const row = parse(s)
    .filter((r) => r.key === key)
    .at(-1);
  const cmd = key + ' "' + v + '"';
  return row
    ? s.slice(0, row.start) + cmd + s.slice(row.end)
    : s +
        (s && !s.endsWith("\n") ? (s.includes("\r\n") ? "\r\n" : "\n") : "") +
        cmd;
}
export function bindings(s: string) {
  let b: Record<string, string[]> = Object.create(null);
  for (const r of parse(s)) {
    const [cmd, key] = r.key.split(" ");
    if (cmd === "unbindall") b = Object.create(null);
    if (cmd === "unbind") delete b[key];
    if (cmd === "bind") (b[key] ??= []).push(r.value);
  }
  return { ...b };
}
export const buys = [
  "vest",
  "vesthelm",
  "defuser",
  "ak47",
  "m4a1",
  "awp",
  "deagle",
  "flashbang",
  "smokegrenade",
  "hegrenade",
];
export function bind(s: string, k: string, v: string) {
  k = k.toLowerCase();
  if (
    !/^[a-z0-9_.,/[\]'\\=-]+$/.test(k) ||
    /["\r\n]/.test(v) ||
    (v.includes(";") &&
      !v.split(";").every((x) => buys.some((n) => "buy " + n === x))) ||
    v.includes("//")
  )
    throw Error("Invalid bind");
  for (const r of parse(s).reverse())
    if (r.key === "bind " + k || r.key === "unbind " + k)
      s = s.slice(0, r.start) + s.slice(r.end);
  return (
    s.trimEnd() +
    "\n" +
    (v ? 'bind "' + k + '" "' + v + '"' : 'unbind "' + k + '"')
  );
}
export const cross = {
  cl_crosshair_length: [0, 64, 8, 1],
  cl_crosshair_thickness: [1, 32, 2, 1],
  cl_crosshair_gap: [-20, 40, 4, 1],
  cl_crosshaircolor_a: [0, 255, 255, 1],
  cl_crosshaircolor_r: [0, 255, 120, 1],
  cl_crosshaircolor_g: [0, 255, 255, 1],
  cl_crosshaircolor_b: [0, 255, 64, 1],
  cl_crosshairdot: [0, 1, 0, 1],
  cl_crosshair_drawoutline: [0, 2, 1, 1],
  cl_crosshairstyle: [0, 9, 4, 1],
  cl_crosshair_dynamic_splitdist: [0, 127, 3, 1],
  cl_crosshair_dynamic_spread_limit: [0, 255, 255, 1],
};
export const fields: Record<string, number[]> = {
  sensitivity: [0.01, 8, 1.25, 0.01],
  ...cross,
  viewmodel_fov: [60, 68, 60, 1],
  cl_radar_scale: [0.25, 1, 0.7, 0.01],
  hud_scaling: [0.9, 1.1, 1, 0.01],
  volume: [0, 1, 1, 0.01],
  mp_freezetime: [0, 60, 6, 1],
  fps_max: [0, 1000, 120, 1],
};
export const numeric = (v: string) =>
  v === "true" ? 1 : v === "false" ? 0 : v?.trim() ? Number(v) : NaN;
export function invalid(s: string) {
  return parse(s)
    .filter(({ key, value }) => {
      const f = fields[key],
        n = numeric(value);
      return (
        f &&
        (!Number.isFinite(n) ||
          n < f[0] ||
          n > f[1] ||
          (f[3] === 1 && !Number.isInteger(n)))
      );
    })
    .map((r) => r.key);
}
export const build = (obj: Record<string, number>, s = "") =>
  Object.entries(obj).reduce((a, [k, v]) => change(a, k, String(v)), s);

// Only quoted scalar rows from known slot-zero files. Unknown VCFG syntax is ignored.
export function fromUser(files: Record<string, string>) {
  let out = "";
  for (const [file, s] of Object.entries(files)) {
    if (!/^cs2_user_(keys|convars)_0_slot0\.vcfg$/.test(file)) continue;
    for (const line of s.split(/\r?\n/)) {
      const row = /^\s*"([^"]+)"\s+"([^"]+)"\s*$/.exec(line);
      if (!row) continue;
      const key = row[1].toLowerCase(),
        v = row[2];
      if (file.includes("_keys_")) {
        if (
          !/^[+a-zA-Z0-9_ .-]+$/.test(v) ||
          /^(alias|exec|bind|unbind)\b/i.test(v)
        )
          continue;
        try {
          out = bind(out, key, v);
        } catch {
          continue;
        }
      } else if (
        Object.hasOwn(fields, key) &&
        Number.isFinite(numeric(v)) &&
        !invalid(key + " " + v).length
      )
        out = change(out, key, v);
    }
  }
  return out.trim();
}
export function restoreBinds(cfg: string, original: string) {
  const binds = (s: string) =>
    parse(s).filter(
      (r) =>
        r.key.startsWith("bind ") ||
        r.key.startsWith("unbind ") ||
        r.key === "unbindall",
    );
  for (const r of binds(cfg).reverse())
    cfg = cfg.slice(0, r.start) + cfg.slice(r.end);
  return (
    cfg.trimEnd() +
    "\n" +
    binds(original)
      .map((r) => original.slice(r.start, r.end))
      .join("\n")
  );
}
