export const presets = [
  "VANT Lime",
  "Electric Blue",
  "Cyber Purple",
  "Crimson Red",
  "Sunset Orange",
  "Ice Cyan",
  "Neon Pink",
  "Royal Gold",
  "Emerald",
  "Monochrome",
];
export const colors = [
  "#D0FF45",
  "#438AFF",
  "#A855F7",
  "#FF4057",
  "#FF7139",
  "#22D3EE",
  "#FF4DAD",
  "#F8C453",
  "#10B981",
  "#F5F5F5",
];
export const themes = [
  "Midnight Black",
  "Graphite",
  "AMOLED",
  "Light",
  "System",
  "Cherry Blossom Light",
  "Cherry Blossom Dark",
];
const palettes = [
  "090A0C 0E1013 14171B 1B1E24 D0FF45 DCFF77 889885 F5F5F7 959BA7 25282D",
  "191D22 20252C 272C34 323A44 96BAFF ACCAFF 839AC0 F6F8FA B0B9C9 373F4A",
  "000000 000000 090909 151515 F5F5F5 EAEAEA AAAAAA FFFFFF AAAAAA 242424",
  "F3F5FA E8ECF3 FFFFFF F1F3F8 438AFF 599AFF 86B2FF 192134 58647C DAE1EC",
  "",
  "FFF5F8 FFE5EE FFFFFF FFF0F5 FF8FB7 FF75A5 F6B8D0 392B33 856B78 F5D5E2",
  "110D12 181219 211820 2C1E29 FFA8C9 FF8FBB D992B1 FFF4F9 B69AAA 392833",
];
export function palette(i: number) {
  return palettes[
    i === 4 ? (matchMedia("(prefers-color-scheme:light)").matches ? 3 : 0) : i
  ]
    .split(" ")
    .map((c) => "#" + c);
}
export const initial = {
  theme: 0,
  color: colors[0],
  background: "",
  card: "",
  glow: 45,
  shadow: 24,
  petals: true,
  movement: 80,
  scale: 100,
  sidebar: 216,
  glass: 0,
};
export type Look = typeof initial;
export const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);
export function look(data: Partial<Look>): Look {
  const l = { ...initial };
  for (const k of Object.keys(initial) as (keyof Look)[]) {
    const v = data[k];
    if (
      typeof v === "number" &&
      Number.isInteger(v) &&
      typeof l[k] === "number"
    ) {
      const [lo, hi] =
        k === "theme"
          ? [0, 6]
          : k === "sidebar"
            ? [180, 270]
            : k === "scale"
              ? [85, 125]
              : [0, 100];
      if (v >= lo && v <= hi) Object.assign(l, { [k]: v });
    } else if (
      (typeof v === "string" && typeof l[k] === "string" && isHex(v)) ||
      (typeof v === "boolean" && typeof l[k] === "boolean")
    )
      Object.assign(l, { [k]: v });
  }
  return l;
}
export const rgb = (c: string) =>
  [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const hex = (ns: number[]) =>
  "#" +
  ns
    .map((n) =>
      Math.round(Math.max(0, Math.min(n, 255)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
function lum(c: string) {
  return rgb(c).reduce(
    (a, n, i) =>
      a +
      [0.2126, 0.7152, 0.0722][i] *
        (n <= 10 ? n / 3294.6 : ((n / 255 + 0.055) / 1.055) ** 2.4),
    0,
  );
}
export const contrast = (c: string) => (lum(c) > 0.179 ? "#101015" : "#ffffff");
export function readable(c: string, bg: string) {
  const fg = contrast(bg);
  for (let i = 0; i < 11; i++) {
    const a = lum(c),
      b = lum(bg);
    if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5) return c;
    c = hex(rgb(c).map((n, j) => 0.76 * n + 0.24 * rgb(fg)[j]));
  }
  return fg;
}
export function paint(l: Look) {
  const [base, side, surface, up, accent, hover, secondary, txt, mute, line] =
      palette(l.theme),
    bg = l.background || base,
    card = l.card || surface;
  const root = document.documentElement;
  const vars = {
    bg,
    side,
    surface: card,
    card,
    up,
    lime: l.color,
    hover: l.color.toUpperCase() === accent ? hover : l.color,
    secondary,
    text: readable(txt, bg),
    mute: readable(mute, card),
    line,
    ink: contrast(l.color),
    mark: readable(l.color, card),
    cardtext: readable(txt, card),
    glow: l.glow + "%",
    shade: l.shadow / 300,
    sidewidth: l.sidebar + "px",
    alpha: 100 - l.glass * 0.28 + "%",
    speed: l.movement * 2.35 + "ms",
  };
  Object.entries(vars).forEach(([k, v]) =>
    root.style.setProperty("--" + k, String(v)),
  );
  root.style.colorScheme = lum(bg) > 0.3 ? "light" : "dark";
  root.dataset.cherry = String(l.theme >= 5);
  root.dataset.static = String(!l.movement);
  root.style.zoom = String(l.scale / 100);
  root.style.setProperty("--height", 10000 / l.scale + "dvh");
}
