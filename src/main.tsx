import { paint, initial, look } from "./theme";
import { Appearance, Gallery } from "./Appearance";
import { settings, download, pick, toast, defaults } from "./store";
import { FlashButton, Launch, Benchmark, MenuReady } from "./Launch";
import { Disk } from "./Disk";
import { invoke } from "@tauri-apps/api/core";
import { lazy, Suspense, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { motion } from "motion/react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  House,
  SlidersHorizontal,
  Keyboard,
  Crosshair,
  Target,
  Bomb,
  Waypoints,
  ChartNoAxesCombined,
  Wrench,
  Settings,
  PanelLeft,
  Search,
  Minus,
  Square,
  X,
  ArrowUpRight,
  Play,
  RefreshCw,
  ChevronRight,
  Clock3,
  Monitor,
  Gamepad2,
  ShieldCheck,
  ArrowRight,
  Check,
  PanelBottomClose,
  Command,
  Activity,
} from "lucide-react";
import {
  use,
  load,
  t,
  desktop,
  go,
  edit,
  active,
  scan,
  start,
  names,
  apps,
  modes,
  importCfg,
  external,
  close,
} from "./store";
import { Toggle, Select, Modal } from "./ui";
import Studio from "./Studio";
import "./style.css";
import "./skin.css";
const Practice = lazy(() => import("./Practice")),
  Maps = lazy(() => import("./Maps")),
  Chart = lazy(() => import("./Chart"));
const icons = [
  House,
  SlidersHorizontal,
  Keyboard,
  Crosshair,
  Target,
  Bomb,
  Waypoints,
  ChartNoAxesCombined,
  Wrench,
  Settings,
];
function Status() {
  const { sys, busy } = use();
  return (
    <div className="statuses">
      {apps.map((a, i) => {
        const Icon = [Monitor, Gamepad2, ShieldCheck][i];
        return (
          <button
            key={a}
            onClick={() => start(i)}
            disabled={!desktop || busy}
            data-tip={t("Запустить ", "Launch ") + a}
          >
            <Icon />
            {a}
            <small className={sys.active[i] ? "live" : ""}>
              {busy
                ? "…"
                : !desktop
                  ? "Preview"
                  : sys.active[i]
                    ? t("Запущен", "Running")
                    : sys.paths[i]
                      ? t("Найден", "Found")
                      : t("Не найден", "Missing")}
            </small>
          </button>
        );
      })}
    </div>
  );
}
function Avatar() {
  const { d } = use();
  return (
    <div className="row">
      <b className="avatar">{d.name.slice(0, 2).toUpperCase()}</b>
      <div>
        <strong>{d.name}</strong>
        <p>{t("Локальный профиль", "Local profile")}</p>
      </div>
    </div>
  );
}
function Profiles() {
  const { d } = use();
  return (
    <Select
      items={d.profiles.map((p) => p.name)}
      value={d.index}
      on={(index) => edit({ index })}
    />
  );
}
function Home() {
  const { d, launching, busy } = use(),
    p = d.profiles[d.index];
  return (
    <>
      <div className="row spread heading">
        <h1>{t("Игровой центр", "Game center")}</h1>
        <div className="row">
          <p>{t("Профиль запуска", "Launch profile")}</p>
          <Profiles />
        </div>
      </div>
      <div className="home">
        <section className="hero">
          {d.theme >= 5 && d.petals && (
            <div className="petals">
              {[1, 2, 3, 4, 5].map((i) => (
                <i
                  style={{
                    left: 48 + i * 9 + "%",
                    animationDelay: -i * 2.7 + "s",
                  }}
                  key={i}
                />
              ))}
            </div>
          )}
          <span className="eyebrow">
            <i /> COUNTER-STRIKE 2
          </span>
          <h2>{p.ac ? "FACEIT" : "Premier"}</h2>
          <p>
            {modes()[p.mode]} · {p.ac ? "CS2 + Anti-Cheat" : "Steam"}
          </p>
          <div className="row">
            <button
              className="primary big"
              disabled={launching}
              onClick={() => start(1)}
            >
              <Play fill="currentColor" />
              {t("Запустить CS2", "Launch CS2")}
            </button>
            <FlashButton />
            <button
              className="big ghost"
              onClick={() => go(1)}
              aria-label={names()[1]}
            >
              <SlidersHorizontal />
            </button>
          </div>
          <button className="hero-link" onClick={() => settings(6)}>
            Flash Launch ↗
          </button>
        </section>
        <section className="status">
          <div className="row spread">
            <Avatar />
            <button
              className="bare"
              aria-label={t("Обновить", "Refresh")}
              disabled={!desktop || busy}
              onClick={() => scan()}
            >
              <RefreshCw />
            </button>
          </div>
          <Status />
          <p>
            {t(
              "Статус процесса AC не подтверждает готовность к матчу.",
              "AC process status does not confirm match readiness.",
            )}
          </p>
          <button
            className="wide"
            onClick={() => external("https://www.faceit.com/")}
          >
            <b className="face" /> FACEIT <ArrowUpRight />
          </button>
        </section>
      </div>
      <h2 className="sub">{t("Быстрый доступ", "Quick access")}</h2>
      <div className="quick">
        {[4, 1, 6, 5].map((n, i) => {
          const I = icons[n];
          return (
            <button key={i} onClick={() => go(n)}>
              <div className="row spread">
                <I />
                <ArrowUpRight />
              </div>
              <h3>{names()[n]}</h3>
              <p>
                {
                  [
                    t("Начать разминку", "Start warm-up"),
                    p.name,
                    t("Открыть доску", "Open board"),
                    t("Библиотека гранат", "Utility library"),
                  ][i]
                }
              </p>
            </button>
          );
        })}
      </div>
      <div className="home lower">
        <section>
          <div className="row spread">
            <h3>{t("Последние действия", "Recent activity")}</h3>
            <Clock3 />
          </div>
          {d.log.length ? (
            d.log.slice(0, 4).map((v, i) => (
              <div className="entry" key={i}>
                {v}
              </div>
            ))
          ) : (
            <p className="empty">
              {t(
                "Здесь появятся запуски игры, тренировки и изменения CFG.",
                "Launches, workouts and CFG edits will appear here.",
              )}
            </p>
          )}
        </section>
        <section>
          <div className="row spread">
            <h3>{t("Прогресс", "Progress")}</h3>
            <Activity />
          </div>
          {d.records.length ? (
            <Chart />
          ) : (
            <button className="bare mt-4" onClick={() => go(4)}>
              {t("Пройти первую тренировку", "Start first workout")}
              <ArrowRight />
            </button>
          )}
        </section>
      </div>
    </>
  );
}
function Colors() {
  return <Gallery />;
}
function Hardware() {
  const { sys, busy } = use();
  return (
    <div>
      {busy ? (
        <div className="skeleton" />
      ) : sys.hw.length ? (
        sys.hw.map((h, i) => (
          <div className="entry" key={i}>
            {h}
          </div>
        ))
      ) : (
        <p>
          {t("Данные оборудования недоступны", "Hardware data unavailable")}
        </p>
      )}
    </div>
  );
}
function Goal() {
  const { d } = use();
  return (
    <Select
      items={["Premier", "FACEIT", names()[4]]}
      value={d.goal}
      on={(goal) => {
        edit({ goal });
        active({ ac: goal === 1 });
      }}
    />
  );
}
function SettingsPage() {
  const { d, sys, section } = use();
  const names = t(
    "Основные|Внешний вид|Подключение CS2|Steam|FACEIT|Профили|Запуск|Резервные копии|Производительность|Конфиденциальность|Обновления|О VANT|Замеры",
    "General|Appearance|CS2 connection|Steam|FACEIT|Profiles|Launch|Backups|Performance|Privacy|Updates|About VANT|Benchmark",
  ).split("|");
  function prefs() {
    return {
      ...look(d),
      en: d.en,
      small: d.small,
      name: d.name,
      after: d.after,
      keep: d.keep,
    };
  }
  return (
    <div className="stack">
      <div className="row wrap tabs">
        {names.map((n, i) => (
          <button
            key={i}
            className={section === i ? "selected" : ""}
            onClick={() => settings(i)}
          >
            {n}
          </button>
        ))}
      </div>
      {section === 1 ? (
        <Appearance />
      ) : section === 2 || section === 7 ? (
        <Disk center />
      ) : section === 6 ? (
        <Launch />
      ) : section === 12 ? (
        <Benchmark />
      ) : section === 3 || section === 4 ? (
        <section className="stack">
          <h3>{t("Пути к программам", "Executable paths")}</h3>
          {apps.map((a, i) => (
            <label key={a}>
              {a}
              <input
                className="wide mt-2"
                placeholder={
                  sys.paths[i] ||
                  ["steam.exe", "cs2.exe", "faceitclient.exe"][i]
                }
                value={d.paths[i]}
                onChange={(e) =>
                  edit({
                    paths: d.paths.map((v, j) =>
                      j === i ? e.target.value : v,
                    ),
                  })
                }
              />
            </label>
          ))}
          <button disabled={!desktop} onClick={() => scan()}>
            <RefreshCw />
            {t("Проверить", "Scan")}
          </button>
          <Status />
          <p>
            {t(
              "Укажите полный путь к EXE и проверьте его. Статус AC отражает только процесс.",
              "Enter full EXE path and scan. AC only indicates process state.",
            )}
          </p>
        </section>
      ) : section === 5 ? (
        <section className="stack">
          <Profiles />
          <button onClick={() => go(1)}>
            {t("Управление профилями", "Manage profiles")}
          </button>
        </section>
      ) : section === 8 ? (
        <section className="stack">
          <Hardware />
          <button disabled={!desktop} onClick={() => scan()}>
            {t("Обновить", "Refresh")}
          </button>
          <button onClick={() => go(1)}>
            {t("Пресеты и рекомендации", "Presets and recommendations")}
          </button>
        </section>
      ) : section > 8 ? (
        <section className="stack">
          <h2>VANT 1.0.0-RC1</h2>
          <p>
            {t(
              "Локальные данные. Нет телеметрии, автоматических обновлений и подключённого API FACEIT. Независимое приложение.",
              "Local storage. No telemetry, automatic updates or connected FACEIT API. Independent application.",
            )}
          </p>
          <button
            onClick={() =>
              download(
                "VANT-diagnostics.json",
                JSON.stringify({
                  version: "1.0.0-RC1",
                  paths: sys.paths.map(Boolean),
                  processes: sys.active,
                  profiles: d.profiles.length,
                  runs: d.runs.length,
                }),
              )
            }
          >
            {t(
              "Диагностика без путей и имён",
              "Diagnostics without paths or names",
            )}
          </button>
        </section>
      ) : (
        <div className="columns">
          <section className="stack">
            <Avatar />
            <input
              value={d.name}
              maxLength={24}
              onChange={(e) => edit({ name: e.target.value })}
            />
            <Language />
            <Goal />
            <Toggle
              label={t("Компактный режим", "Compact mode")}
              v={d.small}
              on={(small) => edit({ small })}
            />
            {desktop && (
              <>
                <Toggle
                  label={t("Запускать в трее", "Start in tray")}
                  v={d.tray}
                  on={(tray) => edit({ tray })}
                />
                <Toggle
                  label={t("Запуск с Windows", "Start with Windows")}
                  v={d.startup}
                  on={(startup) =>
                    invoke("shortcut", { mode: startup ? "startup" : "remove" })
                      .then(() => edit({ startup }))
                      .catch(toast)
                  }
                />
              </>
            )}
            <div className="row wrap">
              <button
                onClick={() =>
                  download("VANT-settings.json", JSON.stringify(prefs()))
                }
              >
                ↓ JSON
              </button>
              <button
                onClick={() =>
                  pick(".json", (s) => {
                    const a = JSON.parse(s);
                    if (
                      typeof a.en !== "boolean" ||
                      typeof a.small !== "boolean" ||
                      typeof a.name !== "string" ||
                      a.name.length > 24 ||
                      ![0, 1, 2, 3].includes(a.after) ||
                      !Number.isInteger(a.keep) ||
                      a.keep < 2 ||
                      a.keep > 50
                    )
                      throw Error("Settings format");
                    edit({
                      ...look(a),
                      name: a.name,
                      en: a.en,
                      small: a.small,
                      keep: a.keep,
                      after: a.after,
                    });
                  })
                }
              >
                ↑ JSON
              </button>
              <button
                onClick={() =>
                  edit({
                    ...initial,
                    name: defaults.name,
                    en: false,
                    small: false,
                    keep: 12,
                    after: 0,
                  })
                }
              >
                {t(
                  "Сброс оформления и общих параметров",
                  "Reset appearance and general options",
                )}
              </button>
            </div>
          </section>
          <section className="stack">
            <h3>{t("Оформление", "Appearance")}</h3>
            <Gallery />
            <button onClick={() => settings(1)}>
              {t("Персонализация", "Customize")}
            </button>
            <button onClick={() => settings(2)}>Steam / CS2</button>
          </section>
        </div>
      )}
    </div>
  );
}
function Language() {
  return (
    <Select
      items={["Русский", "English"]}
      value={+use().d.en}
      on={(i) => edit({ en: !!i })}
    />
  );
}
function Setup() {
  const [step, set] = useState(0),
    { d } = use();
  function done() {
    edit({ done: true });
    if (d.goal === 2) go(4);
  }
  return (
    <Modal title={"VANT　 /　0" + (step + 1) + "　—　08"} exit={done}>
      <div className="stack py-6">
        <motion.i
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="logo"
        />
        <h1>
          {
            t(
              "Добро пожаловать в VANT|Язык|Поиск программ|Ваш компьютер|Как вы играете?|Импорт конфига|Цвет интерфейса|Всё готово",
              "Welcome to VANT|Language|Find apps|Your PC|How do you play?|Import config|Accent color|Ready to play",
            ).split("|")[step]
          }
        </h1>
        {
          [
            <p>
              {t(
                "Запуск CS2, настройки и тренировки в одном месте. Без регистрации.",
                "Launch CS2, customize and practice locally. No account needed.",
              )}
            </p>,
            <Language />,
            desktop ? <Status /> : <p>Browser preview</p>,
            <Hardware />,
            <Goal />,
            <button onClick={importCfg}>
              {d.profiles[d.index].name} · {t("Импорт CFG", "Import CFG")}
            </button>,
            <Colors />,
            <Avatar />,
          ][step]
        }
      </div>
      <div className="row spread">
        <button onClick={done}>{t("Пропустить", "Skip")}</button>
        <button
          className="primary"
          onClick={() => (step === 7 ? done() : set(step + 1))}
        >
          {step === 7 ? t("Открыть VANT", "Open VANT") : t("Далее", "Continue")}
          <ChevronRight />
        </button>
      </div>
    </Modal>
  );
}
function App() {
  const { page, d, ready, msg } = use(),
    [pal, set] = useState(false),
    [q, query] = useState("");
  useEffect(() => {
    load();
    window.onkeydown = (e) => {
      if (e.ctrlKey && e.code === "KeyK") {
        e.preventDefault();
        query("");
        set(true);
      }
    };
    if (desktop)
      getCurrentWindow()
        .onResized(async () => {
          document.body.classList.toggle(
            "paused",
            document.hidden || (await getCurrentWindow().isMinimized()),
          );
        })
        .catch(toast);
    document.onvisibilitychange = () => {
      document.body.classList.toggle("paused", document.hidden);
      if (!document.hidden) scan(false);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = d.en ? "en" : "ru";
    paint(d);
    const system = matchMedia("(prefers-color-scheme:light)"),
      update = () => paint(d);
    system.addEventListener("change", update);
    return () => system.removeEventListener("change", update);
  }, [
    d.en,
    d.color,
    d.theme,
    d.background,
    d.card,
    d.scale,
    d.glow,
    d.shadow,
    d.movement,
    d.sidebar,
    d.glass,
  ]);
  if (!ready) return <div className="skeleton">{msg}</div>;
  return (
    <div className={"shell " + (d.small ? "small" : "")}>
      <aside>
        <div className="brand">
          <i className="logo" />
          <span>VANT</span>
        </div>
        {icons.map((I, i) => (
          <div key={i} className={i === 9 ? "mt-auto" : ""}>
            {[0, 4, 7].includes(i) && (
              <label>
                {i === 0
                  ? t("Основное", "Main")
                  : i === 4
                    ? t("Практика", "Practice")
                    : t("Анализ", "Analysis")}
              </label>
            )}
            <button
              aria-label={names()[i]}
              data-tip={d.small ? names()[i] : undefined}
              className={page === i ? "current" : ""}
              onClick={() => (i === 9 ? settings(0) : go(i))}
            >
              <I />
              <span>{names()[i]}</span>
            </button>
          </div>
        ))}
        <button className="user" onClick={() => go(9)}>
          <Avatar />
        </button>
      </aside>
      <div className="body">
        <header data-tauri-drag-region>
          <button
            aria-label="Sidebar"
            onClick={() => edit({ small: !d.small })}
          >
            <PanelLeft />
          </button>
          <small>VANT</small>
          <ChevronRight />
          <strong>{names()[page]}</strong>
          <button
            className="ml-auto"
            onClick={() => {
              query("");
              set(true);
            }}
          >
            <Search />
            <kbd>Ctrl K</kbd>
          </button>
          <MenuReady />
          <code>{desktop ? "1.0.0 RC1" : "BROWSER PREVIEW"}</code>
          {desktop &&
            [PanelBottomClose, Minus, Square, X].map((I, i) => (
              <button
                key={i}
                aria-label={
                  t(
                    "В трей|Свернуть|Развернуть|Закрыть",
                    "Tray|Minimize|Maximize|Close",
                  ).split("|")[i]
                }
                onClick={() => {
                  const w = getCurrentWindow();
                  [
                    () => w.hide(),
                    () => w.minimize(),
                    () => w.toggleMaximize(),
                    close,
                  ][i]();
                }}
              >
                <I />
              </button>
            ))}
        </header>
        <main key={page + ":" + use.getState().section}>
          <motion.article
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: d.movement * 0.00225 }}
          >
            {page !== 0 && <h1 className="heading">{names()[page]}</h1>}
            <Suspense fallback={<div className="skeleton" />}>
              {page === 0 ? (
                <Home />
              ) : page < 4 ? (
                <Studio />
              ) : page === 5 || page === 6 ? (
                <Maps />
              ) : page === 9 ? (
                <SettingsPage />
              ) : (
                <Practice />
              )}
            </Suspense>
          </motion.article>
        </main>
      </div>
      {!d.done && <Setup />}
      {pal && (
        <Modal title={t("Перейти", "Go to")} exit={() => set(false)}>
          <input
            autoFocus
            className="wide my-3"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          {names().map(
            (n, i) =>
              n.toLowerCase().includes(q.toLowerCase()) && (
                <button
                  className="wide"
                  key={i}
                  onClick={() => {
                    go(i);
                    set(false);
                  }}
                >
                  {n}
                </button>
              ),
          )}
        </Modal>
      )}
      {msg && !document.querySelector("dialog[open]") && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
