import { mapcode } from "./Launch";
import { start, external } from "./store";
import { useEffect, useState, useRef, type PointerEvent } from "react";
import {
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Upload,
  Trash2,
  Download,
} from "lucide-react";
import {
  use,
  t,
  edit,
  pick,
  download,
  toast,
  type Point,
  type Board,
  type Shape,
  type Line,
} from "./store";
import { Select, img, ask, title, save, remove } from "./ui";
import { maps } from "./mapsList";
const types =
  "Pistol Eco Force Default Rush Split Execute Fake Retake Stack".split(" ");
const tools = [
  "CT",
  "T",
  "arrow",
  "line",
  "zone",
  "grenade",
  "note",
  "pan",
  "plant",
  "view",
];
const blank: Board = {
  map: maps[0],
  bg: "",
  name: "",
  type: types[0],
  items: [],
};
const validPoint = (p: Point) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every((n) => Number.isFinite(n) && Math.abs(n) < 100000);
export function valid(b: Board): boolean {
  return (
    b &&
    maps.includes(b.map) &&
    types.includes(b.type) &&
    typeof b.name === "string" &&
    typeof b.bg === "string" &&
    (!b.bg || /^data:image\/(jpeg|png|webp);base64,/.test(b.bg)) &&
    (!b.frames ||
      (Array.isArray(b.frames) &&
        b.frames.length <= 20 &&
        b.frames.every((items) =>
          valid({ ...b, frames: undefined, items }),
        ))) &&
    (!b.utilities ||
      (Array.isArray(b.utilities) &&
        b.utilities.every((x) => typeof x === "string"))) &&
    (!b.economy || Number.isInteger(b.economy)) &&
    Array.isArray(b.items) &&
    b.items.length < 2000 &&
    b.items.every(
      (s) =>
        s &&
        tools.includes(s.tool) &&
        validPoint(s.a) &&
        validPoint(s.b) &&
        typeof s.label === "string",
    )
  );
}
const color = (k: string) =>
  k === "CT" ? "#75b8ff" : k === "T" ? "#ff8b55" : use.getState().d.color;
function Mark({ s }: { s: Shape }) {
  const {
      a: [x, y],
      b: [u, v],
      tool: k,
      label,
    } = s,
    c = color(k);
  if (k === "line" || k === "arrow")
    return (
      <line
        x1={x}
        y1={y}
        x2={u}
        y2={v}
        stroke={c}
        strokeWidth={5}
        markerEnd={k === "arrow" ? "url(#head)" : undefined}
      />
    );
  if (k === "view") {
    const dx = u - x,
      dy = v - y;
    return (
      <polygon
        points={[
          x + "," + y,
          u - dy * 0.42 + "," + (v + dx * 0.42),
          u + dy * 0.42 + "," + (v - dx * 0.42),
        ].join(" ")}
        fill={c}
        fillOpacity={0.2}
        stroke={c}
      />
    );
  }
  if (k === "zone")
    return (
      <rect
        x={Math.min(x, u)}
        y={Math.min(y, v)}
        width={Math.abs(x - u)}
        height={Math.abs(y - v)}
        stroke={c}
        strokeWidth={3}
        fill={c}
        fillOpacity={0.15}
      />
    );
  return (
    <g>
      {k !== "note" && (
        <circle
          cx={x}
          cy={y}
          r={20}
          fill={c}
          stroke="#13171b"
          strokeWidth={3}
        />
      )}
      <text
        x={x}
        y={y + 6}
        fontSize={k === "note" ? 24 : 17}
        textAnchor="middle"
        fill={k === "note" ? "white" : "#101216"}
        fontWeight="bold"
      >
        {label}
      </text>
    </g>
  );
}
const zero: Point = [0, 0];
export default function Maps() {
  const { page, d } = use(),
    lab = page === 5,
    [b, set] = useState<Board>(blank),
    [past, P] = useState<Shape[][]>([]),
    [future, F] = useState<Shape[][]>([]),
    [tool, T] = useState(0),
    [zoom, Z] = useState(1),
    [origin, O] = useState<Point>(zero),
    [side, S] = useState(0),
    [kind, K] = useState(0),
    [info, I] = useState(""),
    [image, A] = useState(""),
    [points, Q] = useState<Point[]>([]),
    [pan, H] = useState(false);
  const [aim, U] = useState(""),
    [link, L] = useState(""),
    [difficulty, D] = useState(0),
    [throwType, W] = useState(0),
    [playing, J] = useState(-1),
    [econ, E] = useState(0),
    [utility, V] = useState(0);
  const frames = b.frames || [];
  const money = t(
    "Любой бюджет|Пистолетный|Эко|Форс|Полный",
    "Any budget|Pistol|Eco|Force|Full buy",
  ).split("|");
  useEffect(() => {
    if (playing < 0) return;
    const id = setTimeout(
      () => J(playing + 1 < frames.length ? playing + 1 : -1),
      1500,
    );
    return () => clearTimeout(id);
  }, [playing, frames.length]);
  const sides = [t("Все", "All"), "T", "CT"],
    kinds = [sides[0], "Smoke", "Flash", "HE", "Molotov", "Decoy"],
    svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{
    at: Point;
    index: number;
    old: Shape[];
    pan: boolean;
    origin: Point;
  } | null>(null);
  const lines = d.lines.filter(
    (l) =>
      l.map === b.map &&
      (!side || l.side === sides[side]) &&
      (!kind || l.kind === kinds[kind]),
  );
  function load(x: Board) {
    set(x);
    J(-1);
    U("");
    L("");
    W(0);
    D(0);
    P([]);
    F([]);
    Z(1);
    O(zero);
    Q([]);
    I("");
    A("");
  }
  function commit(items: Shape[]) {
    P([...past.slice(-59), b.items]);
    F([]);
    set({ ...b, items });
  }
  function point(e: PointerEvent<SVGSVGElement>): Point {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.getScreenCTM()!.inverse(),
    );
    return [Math.round(p.x), Math.round(p.y)];
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    const a = point(e),
      k = tools[tool],
      isPan = lab ? pan : k === "pan";
    if (lab && !pan) {
      Q(points.length === 2 ? [a] : [...points, a]);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const idx = (e.target as Element)
      .closest("[data-index]")
      ?.getAttribute("data-index");
    const index = idx == null ? -1 : Number(idx);
    drag.current = { at: a, index, old: b.items, pan: isPan, origin };
    if (isPan || index >= 0) return;
    if (k === "note") {
      drag.current = null;
      ask(t("Заметка", "Note"), (label) =>
        commit([...b.items, { tool: k, a, b: a, label }]),
      );
      return;
    }
    if (
      (k === "CT" || k === "T") &&
      b.items.filter((x) => x.tool === k).length >= 5
    ) {
      drag.current = null;
      toast("5 / 5");
      return;
    }
    const label =
      k === "plant"
        ? "C4"
        : k === "grenade"
          ? "G"
          : k + String(1 + b.items.filter((s) => s.tool === k).length);
    commit([...b.items, { tool: k, a, b: a, label }]);
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const r = drag.current;
    if (!r) return;
    const p = point(e),
      dx = p[0] - r.at[0],
      dy = p[1] - r.at[1];
    if (r.pan) {
      O([origin[0] - dx, origin[1] - dy]);
      return;
    }
    if (r.index < 0) {
      set({
        ...b,
        items: b.items.map((s, i) => (i === r.old.length ? { ...s, b: p } : s)),
      });
      return;
    }
    const shift = ([x, y]: Point): Point => [x + dx, y + dy];
    set({
      ...b,
      items: r.old.map((s, i) =>
        i === r.index ? { ...s, a: shift(s.a), b: shift(s.b) } : s,
      ),
    });
  }
  function up() {
    const r = drag.current;
    if (r && r.index >= 0 && !r.pan) {
      P([...past.slice(-59), r.old]);
      F([]);
    }
    drag.current = null;
  }
  function png() {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = 1800;
      c.height = 1300;
      c.getContext("2d")!.drawImage(im, 0, 0, 1800, 1300);
      const a = document.createElement("a");
      a.download = b.map + ".png";
      a.href = c.toDataURL();
      a.click();
      URL.revokeObjectURL(im.src);
    };
    im.onerror = () => toast("PNG error");
    im.src = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg.current!)], {
        type: "image/svg+xml",
      }),
    );
  }
  function open(l: Line) {
    S(sides.indexOf(l.side));
    K(kinds.indexOf(l.kind));
    Q([l.from, l.to]);
    I(l.info);
    U(l.aim || "");
    L(l.link || "");
    W(l.throwType || 0);
    D(l.difficulty || 0);
    A(l.img);
    Z(1);
    O(zero);
  }
  const bg = b.bg || d.backgrounds[b.map];
  const labels = t(
    "CT|T|Стрелка|Линия|Зона|Граната|Текст|Сдвиг|Бомба|Обзор",
    "CT|T|Arrow|Line|Zone|Grenade|Text|Pan|Bomb|View",
  ).split("|");
  return (
    <div className="stack">
      <div className="row wrap">
        <Select
          items={maps}
          value={maps.indexOf(b.map)}
          on={(i) => load({ ...blank, map: maps[i] })}
        />
        {lab ? (
          <>
            <Select items={sides} value={side} on={S} />
            <Select items={kinds} value={kind} on={K} />
            <button className={pan ? "selected" : ""} onClick={() => H(!pan)}>
              {labels[7]}
            </button>
          </>
        ) : (
          <Select
            items={types}
            value={types.indexOf(b.type)}
            on={(i) => set({ ...b, type: types[i] })}
          />
        )}
        <button
          onClick={() =>
            pick(img, (bg) => {
              set({ ...b, bg });
              edit({ backgrounds: { ...d.backgrounds, [b.map]: bg } });
            })
          }
        >
          <Upload />
          {t("Фон карты", "Map background")}
        </button>
        <button aria-label="+" onClick={() => Z(Math.min(5, zoom + 0.5))}>
          <ZoomIn />
        </button>
        <button aria-label="-" onClick={() => Z(Math.max(1, zoom - 0.5))}>
          <ZoomOut />
        </button>
        <button
          onClick={() => {
            Z(1);
            O(zero);
          }}
        >
          {zoom}×
        </button>
      </div>
      <div className="home">
        <div className="stack">
          {!lab && (
            <div className="row wrap">
              {labels.map((l, i) => (
                <button
                  key={i}
                  className={tool === i ? "selected" : ""}
                  onClick={() => T(i)}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
          <svg
            style={{ pointerEvents: playing >= 0 ? "none" : "auto" }}
            ref={svg}
            className="board"
            viewBox={[...origin, 900 / zoom, 650 / zoom].join(" ")}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          >
            <defs>
              <pattern
                id="grid"
                width={50}
                height={50}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M50 0H0V50"
                  stroke="#313841"
                  strokeWidth="1.5"
                  fill="none"
                />
              </pattern>
              <marker
                id="head"
                markerWidth={6}
                markerHeight={6}
                orient="auto"
                refX={5}
                refY={3}
              >
                <path d="M0 0L6 3L0 6Z" fill={use.getState().d.color} />
              </marker>
            </defs>
            <rect
              x="-10000"
              y="-10000"
              width="20000"
              height="20000"
              fill="#13181e"
            />
            <rect width="900" height="650" fill="url(#grid)" />
            {bg ? (
              <image href={bg} width={900} height={650} />
            ) : (
              <text x="32" y="52" fontSize="22" fill="#858e9a">
                {b.map} / {t("Сетка 900 × 650", "Grid 900 × 650")}
              </text>
            )}
            {lab ? (
              <>
                {points[1] && (
                  <Mark
                    s={{ a: points[0], b: points[1], tool: "arrow", label: "" }}
                  />
                )}
                {points.map((a, i) => (
                  <Mark
                    key={i}
                    s={{ a, b: a, tool: i ? "CT" : "T", label: String(i + 1) }}
                  />
                ))}
              </>
            ) : (
              (frames[playing] || b.items).map((s, i) => (
                <g data-index={i} key={i}>
                  <Mark s={s} />
                </g>
              ))
            )}
          </svg>
          {!lab && (
            <section className="stack">
              <div className="row wrap">
                <button
                  disabled={frames.length >= 20}
                  onClick={() => set({ ...b, frames: [...frames, b.items] })}
                >
                  + {t("Этап", "Stage")}
                </button>
                <button
                  disabled={!frames.length}
                  onClick={() => J(playing < 0 ? 0 : -1)}
                >
                  {playing < 0 ? t("Воспроизвести", "Play") : t("Стоп", "Stop")}
                </button>
                {frames.map((x, i) => (
                  <button
                    key={i}
                    className={playing === i ? "selected" : ""}
                    onClick={() => {
                      J(-1);
                      commit(x);
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  disabled={!frames.length}
                  onClick={() => {
                    J(-1);
                    set({ ...b, frames: frames.slice(0, -1) });
                  }}
                >
                  −
                </button>
              </div>
              <Select
                items={money}
                value={b.economy || 0}
                on={(economy) => set({ ...b, economy })}
              />
              <div className="row wrap">
                {kinds.slice(1).map((k) => (
                  <button
                    key={k}
                    className={b.utilities?.includes(k) ? "selected" : ""}
                    onClick={() =>
                      set({
                        ...b,
                        utilities: b.utilities?.includes(k)
                          ? b.utilities.filter((v) => v !== k)
                          : [...(b.utilities || []), k],
                      })
                    }
                  >
                    {k}
                  </button>
                ))}
              </div>
              <h3>{b.map}</h3>
              {brief(b.map)}
            </section>
          )}
          <p>
            {lab
              ? t(
                  "Клик 1 — бросок, клик 2 — приземление. Координаты относятся к сетке.",
                  "Click for throw, then landing. Coordinates refer to the grid.",
                )
              : t(
                  "Выберите инструмент и рисуйте. Перетаскивайте объекты. Сохраните перед сменой карты.",
                  "Choose a tool and draw. Drag objects to move. Save before switching maps.",
                )}
          </p>
        </div>
        <section className="stack">
          {lab ? (
            <>
              <h3>{t("Своя раскидка", "New lineup")}</h3>
              <code>
                {points.map((p) => p.join(", ")).join(" → ") ||
                  t("Отметьте две точки", "Place two points")}
              </code>
              <textarea
                placeholder={t(
                  "Позиция, ориентир и бросок",
                  "Position, aim and throw",
                )}
                value={info}
                onChange={(e) => I(e.target.value)}
              />
              <input
                placeholder={t("Точка прицеливания", "Aim point")}
                value={aim}
                onChange={(e) => U(e.target.value)}
              />
              <Select
                items={t(
                  "Стоя|С прыжком|На бегу|Присев",
                  "Standing|Jump|Run|Crouch",
                ).split("|")}
                value={throwType}
                on={W}
              />
              <Select
                items={t("Легко|Средне|Сложно", "Easy|Medium|Hard").split("|")}
                value={difficulty}
                on={D}
              />
              <input
                placeholder="https://…"
                value={link}
                onChange={(e) => L(e.target.value)}
              />
              {link && (
                <button
                  onClick={() =>
                    navigator.clipboard
                      .writeText(link)
                      .then(() => toast("OK"))
                      .catch(toast)
                  }
                >
                  {t("Копировать ссылку", "Copy link")}
                </button>
              )}
              <button onClick={() => start(1, false, mapcode(b.map))}>
                {t("Запуск практики", "Start practice")}
              </button>
              <button onClick={() => pick(img, A)}>
                {t("Фото позиции", "Position image")}
              </button>
              {image && <img src={image} />}
              <button
                className="primary"
                disabled={!side || !kind || points.length !== 2}
                onClick={() =>
                  ask(title(), (name) =>
                    edit(
                      {
                        lines: [
                          ...d.lines,
                          {
                            name,
                            map: b.map,
                            kind: kinds[kind],
                            side: sides[side],
                            info,
                            aim,
                            throwType,
                            difficulty,
                            link,
                            img: image,
                            from: points[0],
                            to: points[1],
                          },
                        ],
                      },
                      name,
                    ),
                  )
                }
              >
                {save()}
              </button>
              <p>
                {t(
                  "Для сохранения укажите сторону и гранату.",
                  "Select side and grenade to save.",
                )}
              </p>
              <h3>
                {t("Библиотека", "Library")} · {lines.length}
              </h3>
              <div className="row wrap">
                <button
                  onClick={() =>
                    download("VANT-lineups.json", JSON.stringify(d.lines))
                  }
                >
                  ↓ JSON
                </button>
                <button
                  onClick={() =>
                    pick(".json", (s) => {
                      const data = JSON.parse(s);
                      if (
                        !Array.isArray(data) ||
                        data.length > 500 ||
                        !data.every(validLine)
                      )
                        throw Error("Invalid lineups");
                      edit({ lines: [...d.lines, ...data] });
                    })
                  }
                >
                  ↑ JSON
                </button>
                <button onClick={() => external("https://csnades.gg/")}>
                  CSNADES ↗
                </button>
              </div>
              {lines
                .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite))
                .map((l, i) => (
                  <div className="row" key={i}>
                    <button
                      aria-label="Favorite"
                      className={l.favorite ? "selected" : ""}
                      onClick={() =>
                        edit({
                          lines: d.lines.map((x) =>
                            x === l ? { ...x, favorite: !x.favorite } : x,
                          ),
                        })
                      }
                    >
                      ★
                    </button>
                    <button onClick={() => open(l)}>
                      {l.name} · {l.side} / {l.kind}
                    </button>
                    <button
                      aria-label={remove()}
                      onClick={() =>
                        edit({ lines: d.lines.filter((x) => x !== l) })
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
            </>
          ) : (
            <>
              <h3>{b.name || t("Новый раунд", "New round")}</h3>
              <div className="row wrap">
                <button
                  disabled={!past.length}
                  aria-label="Undo"
                  onClick={() => {
                    F([...future, b.items]);
                    set({ ...b, items: past.at(-1)! });
                    P(past.slice(0, -1));
                  }}
                >
                  <Undo2 />
                </button>
                <button
                  disabled={!future.length}
                  aria-label="Redo"
                  onClick={() => {
                    P([...past, b.items]);
                    set({ ...b, items: future.at(-1)! });
                    F(future.slice(0, -1));
                  }}
                >
                  <Redo2 />
                </button>
                <button onClick={() => commit([])}>
                  {t("Очистить", "Clear")}
                </button>
              </div>
              <button
                className="primary"
                onClick={() =>
                  ask(
                    title(),
                    (name) => {
                      const x = { ...b, name, bg: bg || "" };
                      edit(
                        {
                          boards: [
                            x,
                            ...d.boards.filter(
                              (y) => y.name !== name || y.map !== x.map,
                            ),
                          ],
                        },
                        name,
                      );
                      set(x);
                    },
                    b.name,
                  )
                }
              >
                {save()}
              </button>
              <button
                onClick={() =>
                  pick(".json", (s) => {
                    const data = JSON.parse(s);
                    if (!valid(data)) throw Error("Invalid VANT JSON");
                    load(data);
                  })
                }
              >
                <Upload />
                JSON
              </button>
              <div className="row">
                <button
                  onClick={() =>
                    download(
                      "vant.json",
                      JSON.stringify({ ...b, bg: bg || "" }),
                    )
                  }
                >
                  <Download />
                  JSON
                </button>
                <button onClick={png}>
                  <Download />
                  PNG
                </button>
              </div>
              <h3>
                {t("Сохранённые", "Saved")} · {d.boards.length}
              </h3>
              <Select items={money} value={econ} on={E} />
              <Select items={kinds} value={utility} on={V} />
              {d.boards
                .filter(
                  (x) =>
                    (!econ || x.economy === econ) &&
                    (!utility || x.utilities?.includes(kinds[utility])),
                )
                .map((x, i) => (
                  <div className="row" key={i}>
                    <button onClick={() => load(x)}>
                      {x.map} · {x.name}
                    </button>
                    <button
                      aria-label={remove()}
                      onClick={() =>
                        edit({ boards: d.boards.filter((y) => y !== x) })
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function validLine(x: Line) {
  return (
    x &&
    maps.includes(x.map) &&
    ["T", "CT"].includes(x.side) &&
    ["Smoke", "Flash", "HE", "Molotov", "Decoy"].includes(x.kind) &&
    validPoint(x.from) &&
    validPoint(x.to) &&
    typeof x.name === "string" &&
    typeof x.info === "string" &&
    typeof x.img === "string" &&
    (!x.img || /^data:image\/(jpeg|png|webp);base64,/.test(x.img)) &&
    [x.link, x.aim].every((v) => v === undefined || typeof v === "string") &&
    [x.throwType, x.difficulty].every(
      (v) => v === undefined || Number.isInteger(v),
    )
  );
}
function brief(map: string) {
  const text =
    map === "Mirage"
      ? t(
          "T · Два игрока через дворец и рампу, остальные занимают центр для выхода через коннектор.|CT · Держите окно и коннектор в паре. Игрок с B сообщает о выходе из апартаментов.",
          "T · Split A through palace, ramp and connector after mid control.|CT · Pair window and connector. B calls apartments pressure.",
        )
      : map === "Dust II"
        ? t(
            "T · Займите длину парой и синхронизируйте выход с шортом.|CT · Запросите флешку для длины и оставьте наблюдение за мидом.",
            "T · Pair up on long and time the hit with short.|CT · Request a flash for long and keep mid covered.",
          )
        : map === "Inferno"
          ? t(
              "T · Выманите гранаты на банане, оставьте двоих и проверьте арку.|CT · Сохраните дым на поздний выход B и держите перекрёстный огонь на A.",
              "T · Draw utility at banana, leave two and probe arch.|CT · Save late B smoke and crossfire A.",
            )
          : t(
              "T · Назначьте первого на выход и второго на размен.|CT · Уточните точку сбора для совместного возврата.",
              "T · Assign entry and trade roles.|CT · Agree on a regroup position for retake.",
            );
  return text.split("|").map((v) => <p key={v}>{v}</p>);
}
