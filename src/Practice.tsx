import { Drills, Workshop, Calendar } from "./Drills";
import { useState, useEffect } from "react";
import { Star, Play, Plus, Clock3, ArrowUpRight, Download } from "lucide-react";
import {
  use,
  edit,
  t,
  download,
  external,
  type Program,
  go,
  toast,
} from "./store";
import { Select, save, remove } from "./ui";
import Chart from "./Chart";
import { maps } from "./mapsList";
const names = [
  "Aim",
  "Flick",
  "Tracking",
  "Spray",
  "Counter-Strafing",
  "Movement",
  "Prefire",
  "Reaction",
  "Utility",
  "Retake",
];
const cues = () =>
  t(
    "Переводите прицел между головами ботов, стреляйте одиночными.|Резко переводите прицел на случайную цель. Проверьте точность до выстрела.|Удерживайте прицел на движущейся цели без стрельбы.|Сравните группы по 10 выстрелов по стене с одной дистанции.|Остановитесь после бокового движения и сделайте один точный выстрел.|Пройдите маршрут без остановок, избегайте касаний углов.|Выходите из-за укрытий с прицелом на уровне головы.|Стреляйте по появляющимся целям на тренировочной карте.|Повторите три знакомые раскидки с обеих сторон.|Разберите вход на занятую точку и порядок проверки углов.",
    "Switch between bot heads with single taps.|Flick to a random target and verify before shooting.|Track a moving target without shooting.|Compare ten-shot groups on a wall from the same distance.|Stop after strafing and take one accurate shot.|Follow a route without stopping or clipping corners.|Peek with the crosshair at head height.|Shoot appearing targets on a practice map.|Repeat three known throws from each side.|Plan entry and clearing order for an occupied site.",
  ).split("|");
let session: { p: Program; left: number; end: number } | undefined;
function Training() {
  const { d } = use(),
    [draft, set] = useState<Program>({ minutes: 15, name: "", steps: [] }),
    [, tick] = useState(0);
  const refresh = () => tick((n) => n + 1);
  function start(p: Program) {
    const left = p.minutes * 60000;
    session = { p, left, end: Date.now() + left };
    refresh();
  }
  function finish() {
    if (!session) return;
    const { p } = session;
    edit(
      {
        records: [
          { date: Date.now(), name: p.name, minutes: p.minutes },
          ...use.getState().d.records,
        ],
      },
      p.name + " · " + p.minutes + " min",
    );
    session = undefined;
    refresh();
    toast(t("Тренировка завершена", "Workout complete"));
  }
  const running = !!session?.end;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      if (session?.end && !document.hidden) {
        session.left = Math.max(0, session.end - Date.now());
        if (session.left === 0) finish();
        else refresh();
      }
    }, 500);
    return () => clearInterval(id);
  }, [running]);
  if (session) {
    const { left, p, end } = session,
      sec = Math.ceil(left / 1000),
      i = Math.min(
        p.steps.length - 1,
        Math.floor((1 - left / (p.minutes * 60000)) * p.steps.length),
      ),
      step = p.steps[i];
    return (
      <section className="stack">
        <p>
          {p.name} · {i + 1} / {p.steps.length}
        </p>
        <h1>{step}</h1>
        <code className="accent text-7xl">
          {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}
        </code>
        <h3>{cues()[names.indexOf(step)]}</h3>
        <div className="row">
          <button
            onClick={() => {
              session!.end = end ? 0 : Date.now() + left;
              refresh();
            }}
          >
            {end ? t("Пауза", "Pause") : t("Продолжить", "Resume")}
          </button>
          <button
            onClick={() => {
              session = undefined;
              refresh();
            }}
          >
            {t("Прервать", "Cancel")}
          </button>
        </div>
        <p>{p.steps.join(" → ")}</p>
      </section>
    );
  }
  const programs = [5, 15, 30, 60]
    .map((minutes, i) => ({
      minutes,
      name: t("Разминка", "Warm-up"),
      steps: names.slice(0, [2, 4, 6, 10][i]),
    }))
    .concat(d.programs);
  return (
    <div className="stack">
      <Drills />
      <div className="quick">
        {programs.map((p, i) => (
          <button key={i} onClick={() => start(p)}>
            <div className="row spread">
              <Clock3 />
              <Play />
            </div>
            <h3>
              {p.minutes} min · {p.name}
            </h3>
            <p>
              {p.steps.length} {t("этапов", "steps")}
            </p>
          </button>
        ))}
      </div>
      <div className="home">
        <div className="columns">
          {[...names]
            .sort((a, b) => +d.favorites.includes(b) - +d.favorites.includes(a))
            .map((n) => (
              <section className="stack" key={n}>
                <div className="row spread">
                  <h3>{n}</h3>
                  <button
                    aria-label={t("Избранное", "Favorite")}
                    className="bare"
                    onClick={() =>
                      edit({
                        favorites: d.favorites.includes(n)
                          ? d.favorites.filter((v) => v !== n)
                          : [...d.favorites, n],
                      })
                    }
                  >
                    <Star
                      fill={d.favorites.includes(n) ? "var(--lime)" : "none"}
                    />
                  </button>
                </div>
                <p>{cues()[names.indexOf(n)]}</p>
                <div className="row mt-auto">
                  <button
                    onClick={() => start({ name: n, steps: [n], minutes: 5 })}
                  >
                    <Play />5 min
                  </button>
                  <button
                    onClick={() =>
                      set({ ...draft, steps: [...draft.steps, n] })
                    }
                  >
                    <Plus />
                    {t("В план", "Add")}
                  </button>
                </div>
              </section>
            ))}
        </div>
        <div>
          <section className="stack sticky top-2">
            <h3>{t("Моя программа", "Custom program")}</h3>
            <input
              placeholder={t("Название", "Name")}
              value={draft.name}
              onChange={(e) => set({ ...draft, name: e.target.value })}
            />
            <label>
              {draft.minutes} min
              <input
                type="range"
                min={1}
                max={120}
                value={draft.minutes}
                onChange={(e) => set({ ...draft, minutes: +e.target.value })}
              />
            </label>
            <p>
              {t(
                "Добавляйте по порядку. Время делится поровну. Нажмите этап для удаления.",
                "Add in order. Time is split evenly. Click a step to remove it.",
              )}
            </p>
            <div className="row wrap">
              {draft.steps.map((n, i) => (
                <button
                  key={i}
                  onClick={() =>
                    set({
                      ...draft,
                      steps: draft.steps.filter((_, j) => i !== j),
                    })
                  }
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              className="primary"
              disabled={!draft.name.trim() || !draft.steps.length}
              onClick={() => {
                edit({ programs: [...d.programs, draft] });
                set({ ...draft, name: "", steps: [] });
              }}
            >
              {save()}
            </button>
            <input
              value={d.workshop}
              onChange={(e) => edit({ workshop: e.target.value })}
              placeholder="https://steamcommunity.com/…"
            />
            <Workshop />
          </section>
        </div>
      </div>
    </div>
  );
}
function Tools() {
  const [dpi, D] = useState(800),
    [newdpi, ND] = useState(1600),
    [native, HN] = useState(1440),
    [sens, S] = useState(1),
    [cash, C] = useState(4000),
    [cost, B] = useState(2700),
    [height, H] = useState(1080),
    [ratio, R] = useState(0),
    [bans, ban] = useState<string[]>([]),
    [note, N] = useState(""),
    { d } = use();
  function field(l: string, v: number, on: (v: number) => void) {
    return (
      <label>
        {l}
        <input
          className="wide mt-2"
          inputMode="decimal"
          value={v || ""}
          onChange={(e) => {
            const n = Number(e.target.value.replace(",", "."));
            if (Number.isFinite(n) && n >= 0) on(n);
          }}
        />
      </label>
    );
  }
  return (
    <div className="stack">
      <div className="grid3">
        <section className="stack">
          <h3>eDPI · {+(dpi * sens).toFixed(3)}</h3>
          {field("DPI", dpi, D)}
          {field(t("Новый DPI", "New DPI"), newdpi, ND)}
          <p>
            {t("Новая чувствительность", "New sensitivity")} ·{" "}
            {newdpi ? ((dpi * sens) / newdpi).toFixed(3) : "—"}
          </p>
          <label>
            {t("Чувствительность", "Sensitivity")} · {sens}
            <input
              type="range"
              min=".01"
              max="8"
              step=".01"
              value={sens}
              onChange={(e) => S(+e.target.value)}
            />
          </label>
        </section>
        <section className="stack">
          <h3>
            {t("Остаток", "Remaining")} · $ {cash - cost}
          </h3>
          {field(t("Деньги", "Money"), cash, C)}
          {field(t("Закупка", "Buy"), cost, B)}
        </section>
        <section className="stack">
          <h3>
            {Math.round(height * [16 / 9, 4 / 3, 16 / 10, 5 / 4][ratio])} ×{" "}
            {height}
          </h3>
          {field(t("Высота", "Height"), height, H)}
          {field(t("Высота монитора", "Display height"), native, HN)}
          <p>
            {t("Масштаб", "Scale")} ·{" "}
            {native ? ((100 * height) / native).toFixed(1) + "%" : "—"}
          </p>
          <Select
            items={["16:9", "4:3", "16:10", "5:4"]}
            value={ratio}
            on={R}
          />
        </section>
      </div>
      <section className="stack">
        <h3>
          Map Veto ·{" "}
          {bans.length === 8
            ? maps.find((m) => !bans.includes(m))
            : "AB"[bans.length % 2]}
        </h3>
        <div className="row wrap">
          {maps.map((m) => (
            <button
              key={m}
              disabled={bans.includes(m) || bans.length === 8}
              onClick={() => ban([...bans, m])}
            >
              {m}
            </button>
          ))}
          <button onClick={() => ban([])}>{t("Сброс", "Reset")}</button>
        </div>
        <p>{bans.join(" → ")}</p>
      </section>
      <section className="stack">
        <h3>{t("Дневник сессий", "Session journal")}</h3>
        <textarea value={note} onChange={(e) => N(e.target.value)} />
        <button
          disabled={!note.trim()}
          onClick={() => {
            edit({
              journal: [
                new Date().toLocaleDateString() + " · " + note,
                ...d.journal,
              ],
            });
            N("");
          }}
        >
          {save()}
        </button>
        {d.journal.map((n, i) => (
          <div className="entry" key={i}>
            {n}
          </div>
        ))}
      </section>
    </div>
  );
}
export default function Practice() {
  const { page, d } = use();
  if (page === 4) return <Training />;
  if (page === 8) return <Tools />;
  return (
    <section className="stack">
      <h2>
        {t("Тренировки", "Workouts")} ·{" "}
        {d.records.reduce((s, r) => s + r.minutes, 0)} min
      </h2>
      {d.records.length ? (
        <Chart />
      ) : (
        <button onClick={() => go(4)}>
          {t("Пройти тренировку", "Start training")}
        </button>
      )}
      <Calendar />
      {d.records.map((r, i) => (
        <div className="entry" key={i}>
          {new Date(r.date).toLocaleString()} · {r.name} · {r.minutes} min
        </div>
      ))}
      <p>FACEIT · {t("API не подключён", "API disconnected")}</p>
    </section>
  );
}
