import { create } from "zustand";
import { get, set } from "idb-keyval";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { profile, updateProfile, type Profile } from "./core";
export const desktop = typeof window !== "undefined" && isTauri();
export type Point = [number, number];
export type Shape = { tool: string; a: Point; b: Point; label: string };
export type Board = {
  frames?: Shape[][];
  economy?: number;
  utilities?: string[];
  map: string;
  bg: string;
  name: string;
  type: string;
  items: Shape[];
};
export type Line = {
  aim?: string;
  throwType?: number;
  difficulty?: number;
  link?: string;
  favorite?: boolean;
  map: string;
  side: string;
  kind: string;
  name: string;
  info: string;
  img: string;
  from: Point;
  to: Point;
};
export type Program = { name: string; steps: string[]; minutes: number };
import { initial, look, type Look } from "./theme";
import { listen } from "@tauri-apps/api/event";
export type Run = {
  id: number;
  flash: boolean;
  steam: boolean;
  cold: number;
  ac: boolean;
  map: string | null;
  sent: number;
  process?: number;
  window?: number;
  menu?: number;
};
export type Info = {
  libs: string[];
  accounts: string[];
  dir: string | null;
  manifest: string;
  files: string[];
};
export const defaults = {
  ...initial,
  looks: [] as { name: string; value: Look }[],
  recent: [] as string[],
  savedColors: [] as string[],
  account: "",
  accountProfiles: {} as Record<string, number>,
  keep: 12,
  after: 0,
  prewarm: false,
  tray: false,
  hotkey: "",
  startup: false,
  cold: 0,
  runs: [] as Run[],
  sync: "",
  en: false,
  done: false,
  small: false,

  name: "Player",
  paths: ["", "", ""],
  close: false,
  profiles: [profile()],
  index: 0,
  log: [] as string[],
  sights: [] as Profile[],
  layout: "TKL",
  iso: false,
  custom: "",
  buttons: 2,
  favorites: [] as string[],
  programs: [] as Program[],
  records: [] as { date: number; name: string; minutes: number }[],
  boards: [] as Board[],
  lines: [] as Line[],
  backgrounds: {} as Record<string, string>,
  journal: [] as string[],
  goal: 0,
  workshop: "",
  workshops: [] as string[],
};
type Data = typeof defaults;
type Scan = {
  info?: Info;
  user?: string;
  paths: string[];
  active: boolean[];
  hw: string[];
};
export const use = create(() => ({
  d: defaults,
  page: 0,
  section: 0,
  launching: false,
  ready: false,
  msg: "",
  sys: { paths: ["", "", ""], active: [], hw: [] } as Scan,
  busy: false,
}));
export const t = (ru: string, en: string) => (use.getState().d.en ? en : ru);
let timer: number;
export function toast(msg: unknown) {
  use.setState({ msg: String(msg) });
  clearTimeout(timer);
  timer = window.setTimeout(() => use.setState({ msg: "" }), 3900);
}
export function settings(section: number) {
  use.setState({ page: 9, section });
}
export const go = (page: number) => use.setState({ page });
let pending = Promise.resolve();
export function edit(p: Partial<Data>, event?: string) {
  const d = { ...use.getState().d, ...p };
  if (p.index !== undefined && d.account)
    d.accountProfiles = { ...d.accountProfiles, [d.account]: p.index };
  if (event)
    d.log = [
      new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }) +
        "   " +
        event,
      ...d.log,
    ].slice(0, 30);
  use.setState({ d });
  pending = pending
    .then(() =>
      use.getState().d === d ? set("vant-1", JSON.stringify(d)) : undefined,
    )
    .catch(() =>
      toast(t("Не удалось сохранить данные", "Failed to save data")),
    );
}
export async function close() {
  await pending;
  await getCurrentWindow().close();
}
export function active(p: Partial<Profile>, event?: string) {
  const { profiles, index } = use.getState().d;
  edit({ profiles: updateProfile(profiles, index, p) }, event);
}
export function add(p: Profile) {
  const { profiles } = use.getState().d;
  edit({ profiles: [...profiles, p], index: profiles.length }, p.name);
}
export async function scan(full = true) {
  if (!desktop || use.getState().busy) return;
  use.setState({ busy: true });
  try {
    const sys = await invoke<Scan>("scan", {
      paths: use.getState().d.paths,
      full,
    });
    if (!full) sys.hw = use.getState().sys.hw;
    use.setState({ sys });
    const d = use.getState().d;
    if (!d.account && sys.user && sys.info?.accounts.includes(sys.user))
      edit({ account: sys.user });
  } catch (e) {
    toast(e);
  } finally {
    use.setState({ busy: false });
  }
}
export const apps = ["Steam", "CS2", "FACEIT Anti-Cheat"];
let flight = false;
export function updateRun(id: number, patch: Partial<Run>) {
  const { d } = use.getState();
  edit({ runs: d.runs.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
}
export async function start(
  index: number,
  flash = false,
  map: string | null = null,
  face = false,
) {
  const begin = performance.now(),
    id = Date.now();
  const { d, sys } = use.getState();
  if (!desktop)
    return toast(t("Запуск доступен в Windows", "Launch available on Windows"));
  if (flight) return;
  flight = true;
  use.setState({ launching: true });
  try {
    const run = async (i: number) => {
      if (
        !sys.paths[i] ||
        (d.paths[i] && d.paths[i].toLowerCase() !== sys.paths[i].toLowerCase())
      )
        throw Error(
          apps[i] +
            t(" • Проверьте путь в настройках", " • Check path in settings"),
        );
      await invoke("launch", { index: i, path: sys.paths[i] });
    };
    if (index === 1) {
      const ac = face || d.profiles[d.index].ac;
      if (
        !sys.paths[1] ||
        [0, 1].some(
          (i) =>
            d.paths[i] &&
            d.paths[i].toLowerCase() !== sys.paths[i]?.toLowerCase(),
        )
      )
        throw Error(t("Проверьте пути", "Check paths"));
      if (ac && !sys.active[2]) await run(2);
      const offset = Math.round(performance.now() - begin);
      const result = await invoke<{ steam: boolean; sent: number }>("play", {
        paths: sys.paths.slice(0, 2),
        flash,
        map,
        id,
        offset,
      });
      const sent = result.sent + offset;
      edit({
        runs: [
          { id, flash, ac, map, steam: result.steam, cold: d.cold, sent },
          ...use.getState().d.runs,
        ].slice(0, 20),
      });
    } else await run(index);
    const event = apps[index] + t(" • Запрос отправлен", " • Launch requested");
    edit({}, event);
    toast(event);
    if (index === 1) {
      const action = flash && d.after === 0 ? 1 : d.after;
      const w = getCurrentWindow();
      if (action === 1) await w.minimize();
      if (action === 2) await w.hide();
      if (action === 3) await close();
    } else setTimeout(() => scan(false), 4000);
  } catch (e) {
    toast(e);
  } finally {
    flight = false;
    use.setState({ launching: false });
  }
}
export function migrate(raw: Partial<Data>): Data {
  const d = {
    ...defaults,
    ...raw,
    ...look(raw),
    after: raw.after ?? (raw.close ? 3 : 0),
  };
  if (!Array.isArray(d.profiles) || !d.profiles[d.index])
    throw Error("VANT profile data invalid");
  d.profiles = d.profiles.map((p) => ({ ...p, original: p.original ?? p.cfg }));
  return d;
}
export async function load() {
  try {
    const s = await get("vant-1");
    if (s) use.setState({ d: migrate(JSON.parse(s)) });
  } catch (e) {
    toast(e);
    return;
  }
  use.setState({ ready: true });
  if (!desktop) return;
  const d = use.getState().d;
  await listen<Partial<Run> & { id: number }>("bench", (e) =>
    updateRun(e.payload.id, e.payload),
  );
  await listen("flash-launch", () => {
    void start(1, true);
  });
  if (d.hotkey) invoke("hotkey", { key: d.hotkey }).catch(toast);
  if (d.tray) await getCurrentWindow().hide();
  await scan(!d.prewarm);
  if (d.prewarm && !use.getState().sys.active[0]) await start(0);
}
export function download(name: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function pick(accept: string, fn: (s: string, name: string) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.onchange = async () => {
    const f = input.files?.[0];
    if (!f) return;
    try {
      if (f.size > 5000000) throw Error("Max 5 MB");
      if (accept.startsWith("image")) {
        if (!/^image\/(png|jpeg|webp)$/.test(f.type))
          throw Error("PNG / JPG / WebP");
        const reader = new FileReader();
        reader.onload = () => fn(String(reader.result), f.name);
        reader.readAsDataURL(f);
      } else {
        const text = new TextDecoder("utf-8", { fatal: true }).decode(
          await f.arrayBuffer(),
        );
        if (text.includes("\0")) throw Error("Invalid input");
        fn(text, f.name);
      }
    } catch (e) {
      toast(e);
    }
  };
  input.click();
}
export const importCfg = () =>
  pick(".cfg,.txt", (cfg, name) => add(profile(name, cfg)));
export function external(url: string) {
  if (url === "https://csnades.gg/") {
    desktop
      ? invoke("browse", { url }).catch(toast)
      : window.open(url, "_blank", "noopener");
    return;
  }
  if (
    /^https:\/\/(www\.faceit\.com\/|steamcommunity\.com\/(sharedfiles|workshop)\/)/.test(
      url,
    )
  )
    desktop
      ? invoke("browse", { url }).catch(toast)
      : window.open(url, "_blank", "noopener");
  else toast(t("Проверьте ссылку Steam Workshop", "Check Steam Workshop URL"));
}
export const modes = () =>
  t(
    "Сбалансированный|Максимальный FPS|Минимальная задержка|Максимальное качество|Слабый ПК|Свой",
    "Balanced|Maximum FPS|Low latency|Maximum quality|Low-end PC|Custom",
  ).split("|");
export const names = () =>
  t(
    "Главная|Конфиги|Бинды|Прицел|Тренировки|Раскидки|Тактики|Статистика|Инструменты|Настройки",
    "Home|Configs|Binds|Crosshair|Training|Utility|Tactics|Statistics|Tools|Settings",
  ).split("|");
