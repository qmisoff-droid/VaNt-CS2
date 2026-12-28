import { invoke } from "@tauri-apps/api/core";
import { useState } from "react";
import { use, t, start, edit, external, download, toast } from "./store";
import { mapcode } from "./Launch";
import { maps } from "./mapsList";
import { Select, Modal, Toggle } from "./ui";
export function Workshop() {
  const d = use().d,
    match =
      /^https:\/\/steamcommunity\.com\/(?:sharedfiles|workshop)\/filedetails\/\?id=(\d{1,15})(?:&[^\s]*)?$/.exec(
        d.workshop,
      );
  const id =
    match?.[1] || (/^[1-9]\d{1,14}$/.test(d.workshop) ? d.workshop : "");
  const open = (v: string) =>
    external("https://steamcommunity.com/sharedfiles/filedetails/?id=" + v);
  return (
    <>
      <div className="row">
        <button disabled={!id} onClick={() => open(id)}>
          Steam Workshop
        </button>
        <button
          disabled={!id}
          onClick={() =>
            edit({ workshops: Array.from(new Set([...d.workshops, id])) })
          }
        >
          +
        </button>
      </div>
      <p>
        {t(
          "Проверяется формат ID. Сверьте игру и карту в Steam.",
          "Format check only. Verify game and map on Steam.",
        )}
      </p>
      {d.workshops.map((v) => (
        <div className="row" key={v}>
          <button onClick={() => open(v)}>{v}</button>
          <button
            onClick={() =>
              edit({ workshops: d.workshops.filter((x) => x !== v) })
            }
          >
            ×
          </button>
        </div>
      ))}
    </>
  );
}
export function Drills() {
  const { sys } = use(),
    [cmd, cmdTo] = useState("");
  const [open, O] = useState(false),
    [map, M] = useState(0),
    [time, T] = useState(30),
    [bots, B] = useState(0),
    [ammo, A] = useState(true),
    [trail, G] = useState(true),
    [buy, Y] = useState(true);
  const cfg = [
    "// VANT • Local training only",
    "sv_cheats 1",
    "mp_freezetime 0",
    "mp_roundtime_defuse " + time,
    "mp_maxmoney 60000",
    "mp_startmoney 60000",
    "mp_buytime 3600",
    "mp_buy_anywhere " + Number(buy),
    "sv_infinite_ammo " + Number(ammo),
    "sv_grenade_trajectory_prac_pipreview " + Number(trail),
    "sv_grenade_trajectory_prac_trailtime " + (trail ? 8 : 0),
    "bot_kick",
    ...Array(bots).fill("bot_add"),
    "mp_restartgame 1",
  ].join("\n");
  return (
    <div className="row wrap">
      <Select items={maps} value={map} on={M} />
      <button
        className="primary"
        onClick={() => start(1, false, mapcode(maps[map]))}
      >
        {t("Запуск карты", "Launch map")}
      </button>
      <button onClick={() => O(true)}>{t("Практика", "Practice")} · CFG</button>
      {open && (
        <Modal title={"de_" + mapcode(maps[map])} exit={() => O(false)}>
          <div className="stack my-4">
            <p>
              {t(
                "Только локальная практика. Сохраните файл в game/csgo/cfg. После загрузки карты выполните exec vant_practice в консоли.",
                "Local practice only. Save to game/csgo/cfg. Run exec vant_practice in console after loading map.",
              )}
            </p>
            <label>
              {time} min
              <input
                type="range"
                min={1}
                max={60}
                value={time}
                onChange={(e) => T(+e.target.value)}
              />
            </label>
            <label>
              {t("Боты", "Bots")} · {bots}
              <input
                type="range"
                min={0}
                max={9}
                value={bots}
                onChange={(e) => B(+e.target.value)}
              />
            </label>
            <Toggle label={t("Покупка везде", "Buy anywhere")} v={buy} on={Y} />
            <Toggle
              label={t("Бесконечные патроны", "Unlimited ammo")}
              v={ammo}
              on={A}
            />
            <Toggle label={t("Траектория", "Trajectory")} v={trail} on={G} />
            <textarea readOnly value={cfg} />
            <button
              disabled={!sys.info?.dir}
              onClick={async () => {
                try {
                  const command = await invoke<string>("cfg", {
                    path: sys.paths[1],
                    request: {
                      op: "practice",
                      minutes: time,
                      bots,
                      buy,
                      ammo,
                      trail,
                    },
                  });
                  cmdTo(command);
                  await navigator.clipboard.writeText(command);
                  toast(t("Команда скопирована", "Copied command"));
                } catch (e) {
                  toast(e);
                }
              }}
            >
              {t(
                "Создать отдельный CFG в CS2 и скопировать exec",
                "Create separate CFG in CS2 and copy exec",
              )}
            </button>
            {cmd && <code className="accent">{cmd}</code>}
            <button
              className="primary"
              onClick={() => download("vant_practice.cfg", cfg)}
            >
              ↓ vant_practice.cfg
            </button>
            <p>
              {t(
                "Скопировать команду для локальной консоли",
                "Copy a local console command",
              )}
            </p>
            <div className="row wrap">
              {["noclip", "getpos", "sv_rethrow_last_grenade"].map((c) => (
                <button
                  key={c}
                  onClick={() =>
                    navigator.clipboard
                      .writeText(c)
                      .then(() => toast("OK"))
                      .catch(toast)
                  }
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function Calendar() {
  const { d } = use();
  const counts = new Map<string, number>();
  for (const r of d.records) {
    const day = new Date(r.date).toLocaleDateString();
    counts.set(day, (counts.get(day) || 0) + r.minutes);
  }
  return (
    <div className="row wrap">
      {Array.from({ length: 28 }, (_, i) => {
        const a = new Date();
        a.setDate(a.getDate() + i - 27);
        const day = a.toLocaleDateString(),
          n = counts.get(day) || 0;
        return (
          <span
            key={day}
            style={{
              padding: 8,
              borderRadius: 8,
              background: n ? "var(--lime)" : "var(--up)",
              color: n ? "var(--ink)" : "var(--cardtext)",
            }}
            title={day + " · " + n + " min"}
          >
            {a.getDate()}
          </span>
        );
      })}
    </div>
  );
}
