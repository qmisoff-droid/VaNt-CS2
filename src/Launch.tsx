import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Zap, Timer, Play } from "lucide-react";
import {
  use,
  t,
  edit,
  start,
  desktop,
  settings,
  toast,
  updateRun,
  type Run,
} from "./store";
import { invalid } from "./core";
import { Toggle, Select, save } from "./ui";
import { maps } from "./mapsList";
export const mapcode = (s: string) =>
  s === "Dust II" ? "dust2" : s.toLowerCase();
export function FlashButton() {
  const { launching } = use();
  return (
    <button
      aria-label="Flash Launch"
      className="flash big"
      disabled={launching}
      data-tip="VANT Flash Launch"
      onClick={() => (desktop ? start(1, true) : settings(6))}
    >
      <Zap fill="currentColor" />
    </button>
  );
}
export function Launch() {
  const { d, sys, launching } = use(),
    [key, K] = useState(d.hotkey),
    [map, M] = useState(0);
  return (
    <div className="stack">
      <section className="flashbox stack">
        <div className="row">
          <Zap />
          <h2>VANT Flash Launch</h2>
        </div>
        <p>
          {t(
            "Одноразовый запрос через Steam. Без изменения CFG и параметров Steam. Выигрыш во времени определят ваши замеры.",
            "One Steam request. No edits to CFG or Steam options. Measure actual differences on your system.",
          )}
        </p>
        <div className="row wrap">
          <button
            disabled={launching}
            className="primary"
            onClick={() => start(1, true)}
          >
            <Zap />
            {t("Ультрабыстрый запуск", "Flash Launch")}
          </button>
          <button onClick={() => start(1, true, null, true)}>
            FACEIT + AC
          </button>
          <button onClick={() => settings(12)}>
            <Timer />
            {t("Замеры", "Benchmark")}
          </button>
        </div>
        <p>
          {t(
            "Статус процесса AC не подтверждает готовность к матчу.",
            "An AC process does not confirm match readiness.",
          )}
        </p>
      </section>
      <div className="columns">
        <section className="stack">
          <h3>Flash Ready</h3>
          <Toggle
            label={t("Заранее запускать Steam", "Prelaunch Steam")}
            v={d.prewarm}
            on={(prewarm) => edit({ prewarm })}
          />
          <p>
            {sys.paths[1] || t("Игра не обнаружена", "Game not detected")} ·{" "}
            {sys.active[0] ? "Steam ✓" : "Steam —"}
          </p>
          <p>
            {d.profiles[d.index].name} ·{" "}
            {invalid(d.profiles[d.index].cfg).join(", ") ||
              t("Ошибок диапазона нет", "No range errors")}
          </p>
          <button
            disabled={!desktop || !sys.paths[1]}
            onClick={() =>
              invoke("shortcut", { mode: "flash" })
                .then(() => toast("VANT Flash Launch ✓"))
                .catch(toast)
            }
          >
            {t(
              "Ярлык Steam → CS2 на рабочий стол",
              "Desktop shortcut for Steam → CS2",
            )}
          </button>
          <label>{t("Глобальная комбинация", "Global shortcut")}</label>
          <div className="row">
            <input
              placeholder="Ctrl+Alt+KeyF"
              value={key}
              onChange={(e) => K(e.target.value)}
            />
            <button
              disabled={!desktop}
              onClick={() =>
                invoke("hotkey", { key })
                  .then(() => {
                    edit({ hotkey: key });
                    toast("OK");
                  })
                  .catch(toast)
              }
            >
              {save()}
            </button>
          </div>
        </section>
        <section className="stack">
          <h3>{t("После запуска", "After launch")}</h3>
          <Select
            items={t(
              "Оставить открытым • Flash свернуть|Свернуть|В трей|Закрыть",
              "Stay open • minimize Flash|Minimize|Tray|Quit",
            ).split("|")}
            value={d.after}
            on={(after) => edit({ after })}
          />
          <label>
            {t(
              "Условия следующего замера • укажите вручную",
              "Next run conditions • manual",
            )}
          </label>
          <Select
            items={conditions()}
            value={d.cold}
            on={(cold) => edit({ cold })}
          />
          <label>{t("Локальная карта", "Local map")}</label>
          <Select items={maps} value={map} on={M} />
          <button onClick={() => start(1, false, mapcode(maps[map]))}>
            <Play />
            de_{mapcode(maps[map])}
          </button>
          <p>
            {t(
              "Steam может запросить подтверждение параметров. Доступность карты зависит от установки.",
              "Steam may ask for confirmation. Map availability depends on your installation.",
            )}
          </p>
        </section>
      </div>
    </div>
  );
}
const conditions = () =>
  t(
    "Не указано|Холодный запуск|Повторный запуск",
    "Unspecified|Cold start|Repeat launch",
  ).split("|");
const time = (x?: number) => (x == null ? "—" : (x / 1000).toFixed(3) + " s");
export function Benchmark() {
  const { d } = use(),
    [metric, V] = useState(0),
    runs = d.runs,
    last = runs[0],
    k = (["sent", "process", "window", "menu"] as const)[metric];
  const valid = (r: Run) =>
    r.cold === last.cold &&
    r.steam === last.steam &&
    r.ac === last.ac &&
    r.map === last.map &&
    r[k] != null;
  const set = runs.filter(valid);
  const mean = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;
  const stats = (flash: boolean) => {
    const a = set
        .filter((r) => r.flash === flash)
        .map((r) => r[k]!)
        .sort((x, y) => x - y),
      n = a.length;
    return n
      ? [mean(a), (a[Math.floor(n / 2)] + a[Math.floor((n - 1) / 2)]) / 2, a[0]]
      : [];
  };
  const diff = stats(false)[0] - stats(true)[0];
  const labels = t(
    "Запрос Steam|Процесс|Окно|Меню вручную",
    "Steam request|Process|Window|Manual menu",
  ).split("|");
  return (
    <div className="stack">
      <div className="row spread">
        <h2>Flash Launch Benchmark</h2>
        <button onClick={() => settings(6)}>
          <Zap />
          Flash Launch
        </button>
      </div>
      <div className="row wrap">
        {labels.map((l, i) => (
          <button
            key={i}
            className={metric === i ? "selected" : ""}
            onClick={() => V(i)}
          >
            {l}
          </button>
        ))}
      </div>
      <section className="stack">
        <div className="row spread">
          <h3>
            {t("Последний замер", "Last sample")} · {time(last?.[k])}
          </h3>
          <code>{runs.length} / 20</code>
        </div>
        {last ? (
          <>
            <div className="bars">
              {[...runs].reverse().map((r) => (
                <div
                  key={r.id}
                  data-tip={time(r[k])}
                  style={{
                    height:
                      (100 * (r[k] || 0)) /
                        Math.max(1, ...runs.map((x) => x[k] || 0)) +
                      "%",
                    background: r.flash ? "var(--lime)" : "var(--mute)",
                  }}
                />
              ))}
            </div>
            <p>
              {conditions()[last.cold]} · Steam {last.steam ? "ON" : "OFF"} ·{" "}
              {last.ac ? "AC" : "CS2"} · {last.map || "—"}
            </p>
            {last.cold && Number.isFinite(diff) && stats(false)[0] > 0 ? (
              <strong>
                {diff > 0
                  ? t("Быстрее", "Faster")
                  : t("Ускорения нет", "No speedup")}{" "}
                · {time(Math.abs(diff))} ·{" "}
                {((100 * diff) / stats(false)[0]).toFixed(2)}%
              </strong>
            ) : (
              <p>
                {t(
                  "Пока нет сопоставимой пары с указанным режимом.",
                  "No comparable pair with labeled conditions yet.",
                )}
              </p>
            )}
          </>
        ) : (
          <div className="empty">
            <Timer />
            <h3 className="my-4">
              {t("История запусков пуста", "No launches yet")}
            </h3>
            <p>
              {t(
                "Укажите условия в настройках запуска и запустите CS2 через VANT. Каждый этап измеряется отдельно.",
                "Choose launch conditions and start CS2 through VANT. Each milestone is tracked separately.",
              )}
            </p>
          </div>
        )}
      </section>
      <div className="columns">
        {[false, true].map((f) => (
          <section className="stack" key={String(f)}>
            <h3>
              {f ? "Flash Launch" : t("Обычный запуск", "Regular launch")}
            </h3>
            {t("Среднее|Медиана|Лучшее", "Average|Median|Best")
              .split("|")
              .map((l, i) => (
                <div className="row spread" key={l}>
                  {l}
                  <code>{time(stats(f)[i])}</code>
                </div>
              ))}
          </section>
        ))}
      </div>
      <p>
        {t(
          "Запрос включает возврат из Steam-вызова. Процесс и окно отслеживаются с интервалом 0,5 с до 90 с. Меню подтверждается вручную. При закрытии VANT наблюдение прекращается.",
          "Request includes dispatch return. Process and window sampled every 0.5 s for up to 90 s. Confirm menu manually. Quitting VANT stops monitoring.",
        )}
      </p>
      {runs.map((r) => (
        <div key={r.id} className="entry">
          {new Date(r.id).toLocaleString()} · {r.flash ? "Flash" : "Steam"} ·{" "}
          {conditions()[r.cold]} · Steam {r.steam ? "ON" : "OFF"} · {time(r[k])}
        </div>
      ))}
    </div>
  );
}
export function MenuReady() {
  const r = use((s) => s.d.runs[0]);
  if (!r || r.menu != null || r.process == null || Date.now() - r.id > 600000)
    return null;
  return (
    <button onClick={() => updateRun(r.id, { menu: Date.now() - r.id })}>
      {t("Меню CS2 готово", "CS2 menu ready")}
    </button>
  );
}
