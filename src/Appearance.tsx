import { useEffect, useState } from "react";
import {
  colors,
  contrast,
  hex,
  initial,
  isHex,
  look,
  palette,
  presets,
  rgb,
  themes,
  type Look,
} from "./theme";
import { use, edit, t, download, pick, toast } from "./store";
import { Toggle, ask, title, save } from "./ui";
import { Check, RotateCcw } from "lucide-react";
function hsv(c: string) {
  const [r, g, b] = rgb(c).map((n) => n / 255),
    v = Math.max(r, g, b),
    delta = v - Math.min(r, g, b);
  return [
    delta
      ? ((v === r
          ? (g - b) / delta
          : v === g
            ? (b - r) / delta + 2
            : (r - g) / delta + 4) *
          60 +
          360) %
        360
      : 0,
    v ? (delta / v) * 100 : 0,
    v * 100,
  ];
}
function color([h, s, v]: number[]) {
  return hex(
    [5, 3, 1].map((n) => {
      const k = (n + h / 60) % 6;
      return v * 2.55 * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1)));
    }),
  );
}
export function Gallery() {
  const d = use().d;
  return (
    <div className="gallery">
      {themes.map((name, i) => {
        const [bg, side, card, , accent] = palette(i);
        return (
          <button
            key={i}
            className={d.theme === i ? "selected" : ""}
            onClick={() =>
              edit({ theme: i, color: accent, background: "", card: "" })
            }
          >
            <div style={{ background: bg, borderLeft: "14px solid " + side }}>
              <span style={{ background: accent }} />
              <i style={{ background: card }} />
            </div>
            {name}
          </button>
        );
      })}
    </div>
  );
}
export function Appearance() {
  const d = use().d,
    [code, C] = useState(d.color),
    [h, H] = useState(hsv(d.color));
  useEffect(() => {
    C(d.color);
    if (color(h).toLowerCase() !== d.color.toLowerCase()) H(hsv(d.color));
  }, [d.color]);
  const change = (c: string, remember = false) => {
    if (isHex(c))
      edit({
        color: c,
        ...(remember
          ? { recent: [c, ...d.recent.filter((x) => x !== c)].slice(0, 8) }
          : {}),
      });
  };
  function tune(a: number[]) {
    H(a);
    change(color(a));
  }
  function swatches(list: string[], names?: string[]) {
    return (
      <div className="row wrap">
        {list.map((c, i) => (
          <button
            className="swatch"
            key={i}
            data-tip={names?.[i] || c}
            aria-label={names?.[i] || c}
            style={{ background: c, color: contrast(c) }}
            onClick={() => change(c, true)}
          >
            {d.color === c && <Check />}
          </button>
        ))}
      </div>
    );
  }
  const levels = t(
    "Свечение|Тени|Анимации|Масштаб|Панель навигации|Прозрачность",
    "Glow|Shadows|Motion|Scale|Sidebar|Transparency",
  ).split("|");
  function apply(l: Look) {
    edit(look(l));
  }
  return (
    <div className="stack">
      <Gallery />
      <div className="columns">
        <section className="stack">
          <h3>{t("Акцент", "Accent")}</h3>
          {swatches(colors, presets)}
          <div
            className="spectrum"
            style={{ backgroundColor: "hsl(" + h[0] + " 100% 50%)" }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const r = e.currentTarget.getBoundingClientRect();
              tune([
                h[0],
                (100 * (e.clientX - r.left)) / r.width,
                100 - (100 * (e.clientY - r.top)) / r.height,
              ]);
            }}
            onPointerMove={(e) => {
              if (!e.buttons) return;
              const r = e.currentTarget.getBoundingClientRect(),
                clip = (x: number) => Math.max(0, Math.min(100, x));
              tune([
                h[0],
                clip((100 * (e.clientX - r.left)) / r.width),
                clip(100 - (100 * (e.clientY - r.top)) / r.height),
              ]);
            }}
            onPointerUp={() => change(d.color, true)}
          >
            <i style={{ left: h[1] + "%", top: 100 - h[2] + "%" }} />
          </div>
          <div className="row">
            <input
              aria-label="HEX"
              value={code}
              onChange={(e) => {
                C(e.target.value);
                change(e.target.value);
              }}
              onBlur={() => {
                C(d.color);
                change(d.color, true);
              }}
            />
            {rgb(d.color).map((x, i) => (
              <label key={i}>
                {"RGB"[i]}
                <input
                  className="wide"
                  inputMode="numeric"
                  value={x}
                  onChange={(e) => {
                    const a = rgb(d.color);
                    a[i] = Number(e.target.value);
                    change(hex(a));
                  }}
                />
              </label>
            ))}
          </div>
          {t("Оттенок|Насыщенность|Яркость", "Hue|Saturation|Value")
            .split("|")
            .map((name, i) => (
              <label key={i}>
                {name} · {Math.round(h[i])}
                <input
                  type="range"
                  className={i ? "" : "hue"}
                  max={i ? 100 : 360}
                  value={h[i]}
                  onChange={(e) =>
                    tune(h.map((x, j) => (i === j ? +e.target.value : x)))
                  }
                  onPointerUp={() => change(d.color, true)}
                />
              </label>
            ))}
          {!!d.recent.length && (
            <>
              <p>{t("Недавние", "Recent")}</p>
              {swatches(d.recent)}
            </>
          )}
          <button
            onClick={() =>
              edit({
                savedColors: Array.from(new Set([...d.savedColors, d.color])),
              })
            }
          >
            {t("Запомнить цвет", "Save color")}
          </button>
          {swatches(d.savedColors)}
        </section>
        <section className="stack">
          <div className="row spread">
            <h3>{themes[d.theme]}</h3>
            <button aria-label="Reset" onClick={() => apply(initial)}>
              <RotateCcw />
            </button>
          </div>
          <div className="row">
            {(["background", "card"] as const).map((k, i) => (
              <label key={k}>
                {i ? t("Карточки", "Cards") : t("Фон", "Background")}
                <input
                  type="color"
                  value={d[k] || palette(d.theme)[2 * i]}
                  onChange={(e) => edit({ [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          {(
            ["glow", "shadow", "movement", "scale", "sidebar", "glass"] as const
          ).map((k, i) => (
            <label key={k}>
              {levels[i]} · {d[k]}
              <input
                type="range"
                min={[0, 0, 0, 85, 180, 0][i]}
                max={[100, 100, 100, 125, 270, 100][i]}
                value={d[k]}
                onChange={(e) => edit({ [k]: +e.target.value })}
              />
            </label>
          ))}
          <Toggle
            label={t("Лепестки сакуры", "Cherry petals")}
            v={d.petals}
            on={(petals) => edit({ petals })}
          />
          <div className="row wrap">
            <button
              className="primary"
              onClick={() =>
                ask(title(), (name) =>
                  edit({ looks: [...d.looks, { name, value: look(d) }] }),
                )
              }
            >
              {save()}
            </button>
            <button
              onClick={() =>
                download("VANT-theme.json", JSON.stringify(look(d)))
              }
            >
              ↓ JSON
            </button>
            <button
              onClick={() =>
                pick(".json", (s) => {
                  const data = JSON.parse(s);
                  if (!isHex(data.color)) return toast("HEX?");
                  apply(data);
                })
              }
            >
              ↑ JSON
            </button>
          </div>
          {d.looks.map((l, i) => (
            <button key={i} onClick={() => apply(l.value)}>
              {l.name}
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
