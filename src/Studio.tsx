import { Disk } from "./Disk";
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { diffLines } from "diff";
import {
  Plus,
  Copy,
  Trash2,
  Undo2,
  Download,
  Upload,
  Save,
} from "lucide-react";
import {
  profile,
  fields,
  parse,
  change,
  invalid,
  cross,
  build,
  bindings,
  bind,
  buys,
  restoreBinds,
  numeric,
} from "./core";
import {
  use,
  t,
  active,
  add,
  edit,
  desktop,
  go,
  download,
  toast,
  importCfg,
  modes,
} from "./store";
import { Select, Toggle, Modal, ask, title, save, remove } from "./ui";
const labels = () =>
  t(
    "Чувствительность|Длина|Толщина|Зазор|Непрозрачность|Красный|Зелёный|Синий|Точка|Обводка|Угол обзора оружия|Масштаб радара|Масштаб интерфейса|Громкость|Заморозка в начале раунда|Лимит FPS",
    "Sensitivity|Length|Thickness|Gap|Opacity|Red|Green|Blue|Dot|Outline|Viewmodel FOV|Radar scale|HUD scale|Volume|Freeze time|FPS cap",
  ).split("|");
function Range({
  k,
  v,
  on,
}: {
  k: string;
  v: number;
  on: (v: number) => void;
}) {
  const [min, max, def, step] = fields[k],
    l =
      (
        {
          cl_crosshairstyle: t("Стиль", "Style"),
          cl_crosshair_dynamic_splitdist: t(
            "Динамический разброс",
            "Dynamic split",
          ),
          cl_crosshair_dynamic_spread_limit: t(
            "Предел разброса",
            "Spread limit",
          ),
        } as Record<string, string>
      )[k] ||
      labels()[
        Object.keys(fields)
          .filter(
            (x) =>
              ![
                "cl_crosshairstyle",
                "cl_crosshair_dynamic_splitdist",
                "cl_crosshair_dynamic_spread_limit",
              ].includes(x),
          )
          .indexOf(k)
      ];
  return (
    <div>
      <div className="row spread">
        <strong>{l}</strong>
        <code>{Number.isFinite(v) ? v : "—"}</code>
      </div>
      <input
        aria-label={l}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(v) ? v : def}
        onChange={(e) => on(+e.target.value)}
      />
      <small>{k}</small>
    </div>
  );
}
const values = (s: string) =>
  Object.fromEntries(parse(s).map((r) => [r.key, numeric(r.value)]));
function Config() {
  const { d, sys } = use(),
    p = d.profiles[d.index],
    s = p.cfg,
    [tab, tabTo] = useState(0),
    [raw, setRaw] = useState(false);
  const categories = t(
    "Мышь|Прицел|Модель оружия|Радар|Интерфейс|Звук|Тренировка|Параметры запуска",
    "Mouse|Crosshair|Viewmodel|Radar|HUD|Sound|Training|Launch options",
  ).split("|");
  const k = [
    "sensitivity",
    "cl_crosshair_length",
    "viewmodel_fov",
    "cl_radar_scale",
    "hud_scaling",
    "volume",
    "mp_freezetime",
    "fps_max",
  ][tab];
  const errors = invalid(s),
    path = sys.paths[1],
    v = values(s)[k],
    ram = parseFloat(
      sys.hw
        .find((h) => h.startsWith("RAM"))
        ?.slice(4)
        .replace(",", ".") || "",
    ),
    hz = sys.hw
      .find((h) => h.endsWith("Hz"))
      ?.split("/")
      .pop();
  return (
    <div className="stack">
      <div className="row wrap">
        <button onClick={() => ask(title(), (n) => add(profile(n)))}>
          <Plus />
          {t("Создать", "New")}
        </button>
        <button onClick={() => add({ ...p, name: p.name + " (2)" })}>
          <Copy />
          {t("Копия", "Copy")}
        </button>
        <button
          disabled={d.profiles.length === 1}
          onClick={() => {
            if (confirm(remove() + " " + p.name + "?"))
              edit({
                profiles: d.profiles.filter((_, i) => i !== d.index),
                accountProfiles: Object.fromEntries(
                  Object.entries(d.accountProfiles)
                    .filter(([, i]) => i !== d.index)
                    .map(([k, i]) => [k, i > d.index ? i - 1 : i]),
                ),
                index: 0,
              });
          }}
        >
          <Trash2 />
          {remove()}
        </button>
        <button
          onClick={() => ask(title(), (name) => active({ name }), p.name)}
        >
          {t("Название", "Rename")}
        </button>
        <button onClick={importCfg}>
          <Upload />
          {t("Импорт", "Import")}
        </button>
        <button
          disabled={!!errors.length}
          onClick={() => download("autoexec.cfg", s)}
        >
          <Download />
          CFG
        </button>
      </div>
      <div className="home">
        <section className="stack">
          <div className="row spread">
            <h2>autoexec.cfg</h2>
            <Toggle label={t("Код", "Code")} v={raw} on={setRaw} />
          </div>
          {raw ? (
            <textarea
              spellCheck={false}
              rows={16}
              placeholder="// autoexec.cfg"
              value={s}
              onChange={(e) => active({ cfg: e.target.value })}
            />
          ) : (
            <>
              <div className="row wrap">
                {categories.map((c, i) => (
                  <button
                    key={c}
                    className={tab === i ? "selected" : ""}
                    onClick={() => tabTo(i)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {tab === 1 ? (
                <button onClick={() => go(3)}>
                  {t("Настроить прицел", "Customize crosshair")}
                </button>
              ) : (
                <Range
                  k={k}
                  v={v}
                  on={(n) => active({ cfg: change(s, k, String(n)) })}
                />
              )}
              {tab === 7 && (
                <>
                  <input
                    value={p.options}
                    placeholder={t("Параметры для Steam", "Steam options")}
                    onChange={(e) => active({ options: e.target.value })}
                  />
                  <button
                    onClick={() =>
                      navigator.clipboard
                        .writeText(p.options)
                        .then(() => toast("OK"))
                        .catch(toast)
                    }
                  >
                    {t(
                      "Скопировать для свойств игры в Steam",
                      "Copy for Steam game properties",
                    )}
                  </button>
                </>
              )}
              <p>
                {t(
                  "Прочерк означает, что команда не задана. Изменения сохраняются в профиле.",
                  "A dash means unset. Edits are saved to this profile.",
                )}
              </p>
              <textarea
                readOnly
                rows={7}
                value={s}
                placeholder={t("Пока нет команд", "No commands yet")}
              />
            </>
          )}
          {errors.length > 0 && (
            <p className="danger">
              {t("Вне диапазона", "Out of range")} · {errors.join(", ")}
            </p>
          )}
        </section>
        <section className="stack">
          <h3>{t("Запуск", "Launch")}</h3>
          <Select
            items={modes()}
            value={p.mode}
            on={(mode) => active({ mode })}
          />
          <Toggle
            label="FACEIT Anti-Cheat"
            v={p.ac}
            on={(ac) => active({ ac })}
          />
          <p>
            {t("Совет", "Tip")} ·{" "}
            {
              t(
                "Начните со средних настроек|Снизьте сглаживание и замерьте FPS|Сравните задержку с отключённой вертикальной синхронизацией|Начните с родного разрешения|Снизьте разрешение и качество частиц|Настройте лимит кадров вручную",
                "Try medium settings|Reduce AA and measure FPS|Compare latency with VSync off|Start at native resolution|Lower resolution and particle detail|Adjust FPS cap manually",
              ).split("|")[p.mode]
            }
            .{" "}
            {ram <= 8
              ? t("Закройте лишние приложения.", "Close unused apps.")
              : ""}{" "}
            {hz &&
              t("Проверьте частоту в игре", "Check in-game refresh rate") + hz}
          </p>
          <p>
            {t(
              "Пресет даёт советы. Графику меняйте в игре.",
              "Presets provide advice. Change graphics in game.",
            )}
          </p>
          <p>{path || t("Игра не обнаружена", "Game unavailable")}</p>
        </section>
      </div>
    </div>
  );
}
function Sight() {
  const { d } = use(),
    s = d.profiles[d.index].cfg,
    [bg, set] = useState(0),
    v = values(s);
  const data = Object.fromEntries(
    Object.entries(cross).map(([k, f]) => [
      k,
      Number.isFinite(v[k]) ? v[k] : f[2],
    ]),
  );
  const [len, width, gap, alpha, r, g, b, dot, outline] = Object.values(data);
  const settings = { ...data };
  const style = data.cl_crosshairstyle;
  const [other, compare] = useState("");
  function update(cfg: string) {
    active({ cfg, previousSight: s });
  }

  return (
    <div className="columns">
      <div className="stack">
        <section
          className="preview"
          style={{
            background: [
              "url(/court.svg) center/cover",
              "#878994",
              "#202225",
              "#e8d1ad",
            ][bg],
          }}
        >
          <svg viewBox="-100 -100 200 200" width="100%" height="100%">
            <g
              fill={"rgb(" + [r, g, b] + ")"}
              opacity={alpha / 255}
              stroke="black"
              strokeWidth={outline * 2}
              paintOrder="stroke"
            >
              {[1, 3].includes(style) && (
                <circle
                  fill="none"
                  stroke="currentColor"
                  r={Math.max(1, gap + len)}
                  strokeWidth={width}
                  style={{ color: "rgb(" + [r, g, b] + ")" }}
                />
              )}
              {![1, 3, 6, 8].includes(style) &&
                [0, 90, 180, 270].map((a) => (
                  <rect
                    key={a}
                    transform={"rotate(" + a + ")"}
                    x={gap + width / 2}
                    y={-width / 2}
                    width={len}
                    height={width}
                  />
                ))}
              {style === 8 && (
                <rect
                  x={-len}
                  y={-len}
                  width={len * 2}
                  height={len * 2}
                  fill="none"
                  stroke={"rgb(" + [r, g, b] + ")"}
                  strokeWidth={width}
                />
              )}
              {(dot > 0 || style === 6) && <circle r={width / 2} />}
            </g>
          </svg>
        </section>
        <div className="row wrap">
          <Select
            items={t("Двор|Серый|Тёмный|Песок", "Court|Gray|Dark|Sand").split(
              "|",
            )}
            value={bg}
            on={set}
          />
          <button
            onClick={() =>
              ask(title(), (n) =>
                edit({ sights: [...d.sights, profile(n, build(settings))] }),
              )
            }
          >
            <Save />
            {save()}
          </button>
          <button onClick={() => download("crosshair.cfg", build(settings))}>
            <Download />
            CFG
          </button>
        </div>
        <p>
          {t(
            "Эскиз без симуляции отдачи. Динамика проверяется в игре.",
            "Illustration without recoil simulation. Verify dynamics in game.",
          )}
        </p>
        <button
          disabled={d.profiles[d.index].previousSight === undefined}
          onClick={() => {
            const vals = values(d.profiles[d.index].previousSight || "");
            update(
              build(
                Object.fromEntries(
                  Object.entries(cross).map(([k, f]) => [k, vals[k] ?? f[2]]),
                ),
                s,
              ),
            );
          }}
        >
          {t("Предыдущий прицел", "Previous sight")}
        </button>
        {other && (
          <div className="entry">
            {Object.entries(values(other)).map(
              ([k, v]) =>
                data[k] !== v && (
                  <p key={k}>
                    {k} · {data[k]} → {v}
                  </p>
                ),
            )}
          </div>
        )}
        {d.sights.map((p, i) => (
          <div className="row" key={i}>
            <button onClick={() => compare(p.cfg)}>
              {t("Сравнить", "Compare")}
            </button>
            <button onClick={() => update(build(values(p.cfg), s))}>
              {p.name}
            </button>
            <button
              onClick={() => edit({ sights: d.sights.filter((x) => x !== p) })}
            >
              {remove()}
            </button>
          </div>
        ))}
      </div>
      <section className="columns">
        {Object.entries(data).map(([k, v]) => (
          <Range
            key={k}
            k={k}
            v={v}
            on={(n) => update(build({ ...settings, [k]: n }, s))}
          />
        ))}
      </section>
    </div>
  );
}
const layouts = [
  "60%",
  "65%",
  "75%",
  "TKL",
  "Full Size",
  "CIDOO Q80",
  "Custom",
];
function keys(layout: string, iso: boolean) {
  const full = layout === "Full Size",
    compact = ["65%", "75%", "CIDOO Q80"].includes(layout);
  const rows = [
    "\` 1 2 3 4 5 6 7 8 9 0 - = backspace",
    "tab q w e r t y u i o p [ ] " + (iso ? "" : "\\\\"),
    "capslock a s d f g h j k l semicolon ' " + (iso ? "\\\\ " : "") + "enter",
    "shift " + (iso ? "nonusbackslash " : "") + "z x c v b n m , . / rshift",
    "ctrl alt space ralt rctrl",
  ];
  if (layout === "CIDOO Q80") rows[0] += " del";
  if (layout !== "60%") {
    rows.unshift(
      layout === "65%" ? "esc" : "esc f1 f2 f3 f4 f5 f6 f7 f8 f9 f10 f11 f12",
    );
    (layout === "CIDOO Q80"
      ? [
          "",
          "",
          "pgup",
          "pgdn",
          "uparrow end",
          "leftarrow downarrow rightarrow",
        ]
      : compact
        ? [
            "",
            "del",
            "home",
            "pgup",
            "uparrow",
            "leftarrow downarrow rightarrow",
          ]
        : [
            "",
            "ins home pgup",
            "del end pgdn",
            "",
            "uparrow",
            "leftarrow downarrow rightarrow",
          ]
    ).forEach((a, i) => (rows[i] += " " + a));
    if (full)
      [
        "",
        "numlock kp_divide kp_multiply kp_minus",
        "kp_7 kp_8 kp_9 kp_plus",
        "kp_4 kp_5 kp_6",
        "kp_1 kp_2 kp_3 kp_enter",
        "kp_0 kp_del",
      ].forEach((a, i) => (rows[i] += " " + a));
  } else rows[0] = "esc " + rows[0].slice(2);
  return rows.join("\n");
}
function Binds() {
  const { d } = use(),
    s = d.profiles[d.index].cfg,
    b = bindings(s),
    [key, choose] = useState(""),
    [q, search] = useState(""),
    [val, set] = useState("");
  const groups = t(
    "Перемещение|Оружие|Гранаты|Покупка|Коммуникация|Интерфейс|Локальная тренировка|Радио",
    "Movement|Weapons|Grenades|Buy|Communication|Interface|Local training|Radio",
  ).split("|");
  const actions = [
    ["+forward", "+back", "+left", "+right", "+jump", "+duck"],
    ["slot1", "slot2", "slot3", "+reload"],
    ["slot6", "slot7", "slot8", "slot9", "slot10"],
    ["buymenu"],
    ["voice_modenable_toggle"],
    ["toggleconsole", "+cl_show_team_equipment"],
    ["sv_rethrow_last_grenade", "bot_kick"],
    ["radio1", "radio2", "radio3"],
  ];
  const descriptions = t(
    "Вперёд|Назад|Влево|Вправо|Прыжок|Присесть|Основное|Пистолет|Нож|Перезарядка|Осколочная|Световая|Дым|Ложная|Зажигательная|Меню покупки|Вкл. или выкл. голос|Консоль|Снаряжение команды|Повтор гранаты|Убрать ботов",
    "Forward|Back|Left|Right|Jump|Duck|Primary|Pistol|Knife|Reload|HE|Flash|Smoke|Decoy|Fire|Buy menu|Toggle voice|Console|Team equipment|Rethrow grenade|Kick bots",
  ).split("|");
  const desc = (a: string) => descriptions[actions.flat().indexOf(a)] || a;
  const layout = d.layout === "Custom" ? d.custom : keys(d.layout, d.iso);
  function keycap(k: string, i: number) {
    return (
      <button
        key={i}
        data-tip={b[k]?.at(-1) || k}
        className={b[k]?.length > 1 ? "danger" : b[k] ? "selected" : ""}
        style={{ flexGrow: k === "space" ? 6 : k.length > 3 ? 1.5 : 1 }}
        onClick={() => {
          choose(k);
          set(b[k]?.at(-1) || "");
          search("");
        }}
      >
        {k
          .replace("arrow", "")
          .replace("backspace", "back")
          .replace("semicolon", ";")
          .toUpperCase()}
      </button>
    );
  }
  function apply(v: string) {
    try {
      active({ cfg: bind(s, key, v) }, key + " → " + (v || "unbind"));
      choose("");
    } catch (e) {
      toast(e);
    }
  }
  return (
    <div className="stack">
      <div className="row wrap">
        <Select
          items={layouts}
          value={layouts.indexOf(d.layout)}
          on={(i) => edit({ layout: layouts[i], custom: d.custom || layout })}
        />
        <button onClick={importCfg}>{t("Импорт CFG", "Import CFG")}</button>
        <button
          onClick={() =>
            active({ cfg: restoreBinds(s, d.profiles[d.index].original || "") })
          }
        >
          {t("Исходные бинды", "Original binds")}
        </button>
        <Toggle
          label={d.iso ? "ISO" : "ANSI"}
          v={d.iso}
          on={(iso) => edit({ iso })}
        />
        <button
          onClick={() =>
            download(
              "binds.cfg",
              parse(s)
                .filter(
                  (r) =>
                    r.key.startsWith("bind ") || r.key.startsWith("unbind"),
                )
                .map((r) => s.slice(r.start, r.end))
                .join("\n"),
            )
          }
        >
          <Download />
          CFG
        </button>
      </div>
      {d.layout === "Custom" && (
        <textarea
          value={d.custom}
          onChange={(e) => edit({ custom: e.target.value.toLowerCase() })}
        />
      )}
      <section className="keyboard">
        {layout.split("\n").map((row, i) => (
          <div key={i}>
            {row.trim().split(/\s+/).filter(Boolean).map(keycap)}
          </div>
        ))}
      </section>
      <div className="columns">
        <section className="row">
          <div className="mouse">
            {["mouse1", "mouse3", "mouse2"].map(keycap)}
          </div>
          <div className="stack">
            <Select
              items={[0, 1, 2].map(
                (n) => t("Боковые кнопки", "Side buttons") + " · " + n,
              )}
              value={d.buttons}
              on={(buttons) => edit({ buttons })}
            />
            <div className="row wrap">
              {["mouse4", "mouse5"]
                .slice(0, d.buttons)
                .concat("mwheelup", "mwheeldown")
                .map(keycap)}
            </div>
          </div>
        </section>
        <section className="stack">
          <h3>
            {t("Назначения", "Bindings")} · {Object.keys(b).length}
          </h3>
          {Object.keys(b).length === 0 && (
            <p>
              {t(
                "Выберите клавишу или импортируйте CFG.",
                "Choose a key or import a CFG.",
              )}
            </p>
          )}
          {Object.entries(b).map(([k, v]) => (
            <button
              key={k}
              className={v.length > 1 ? "danger" : ""}
              onClick={() => {
                choose(k);
                set(v.at(-1)!);
                search("");
              }}
            >
              {k} → {v.join(" / ")}
            </button>
          ))}
        </section>
      </div>
      {key && (
        <Modal title={key.toUpperCase()} exit={() => choose("")}>
          <div className="stack mt-4">
            {b[key] && (
              <p className="danger">
                {t("Будет заменено", "Will replace")} · {b[key].join(" / ")}
              </p>
            )}
            <input
              placeholder={t("Поиск действий", "Search actions")}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <label>
              {t("Закупка • нажмите для выбора", "Buy • select items")}
            </label>
            <div className="row wrap">
              {buys.map((n) => {
                const cmd = "buy " + n;
                const selected = val.split(";").includes(cmd);
                return (
                  <button
                    key={n}
                    className={selected ? "selected" : ""}
                    onClick={() =>
                      set(
                        selected
                          ? val
                              .split(";")
                              .filter((x) => x !== cmd)
                              .join(";")
                          : val.startsWith("buy ")
                            ? val + ";" + cmd
                            : cmd,
                      )
                    }
                  >
                    {n}
                  </button>
                );
              })}
            </div>
            {groups.map((g, i) => (
              <div key={g}>
                <label>{g}</label>
                <div className="row wrap">
                  {actions[i]
                    .filter((a) =>
                      (g + a + desc(a)).toLowerCase().includes(q.toLowerCase()),
                    )
                    .map((a) => (
                      <button
                        className={val === a ? "selected" : ""}
                        key={a}
                        onClick={() => set(a)}
                      >
                        {a}
                        <small>{desc(a)}</small>
                      </button>
                    ))}
                </div>
              </div>
            ))}
            <input
              placeholder={t("Своя команда", "Custom command")}
              value={val}
              onChange={(e) => set(e.target.value)}
            />
            <div className="row">
              <button
                className="primary"
                disabled={!val.trim()}
                onClick={() => apply(val.trim())}
              >
                {save()}
              </button>
              <button onClick={() => apply("")}>
                {t("Сбросить", "Reset")}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
export default function Studio() {
  const { page, d } = use();
  return (
    <div className="stack">
      <div className="row">
        <label>{t("Активный профиль", "Active profile")}</label>
        <Select
          items={d.profiles.map((p) => p.name)}
          value={d.index}
          on={(index) => edit({ index })}
        />
        {page !== 1 && <button onClick={() => go(1)}>autoexec.cfg</button>}
      </div>
      <Disk />
      {page === 1 ? <Config /> : page === 2 ? <Binds /> : <Sight />}
    </div>
  );
}
