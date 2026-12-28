import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { diffLines } from "diff";
import { Database, RefreshCw, ShieldCheck } from "lucide-react";
import {
  use,
  t,
  desktop,
  edit,
  add,
  settings,
  toast,
  scan,
  download,
  start,
} from "./store";
import { profile, invalid, bindings, fromUser } from "./core";
import { Modal, Select, Toggle } from "./ui";
type Files = [string | null, string | null];
type Entry = {
  id: string;
  name: string;
  date: number;
  size: number;
  account: string;
  invalid?: boolean;
};
type Info = {
  current: Files;
  next: Files;
  writable: boolean;
  list: Entry[];
  running: boolean | null;
};
type Request = { text?: string; id?: string; replace?: boolean };
function compare(a: string | null, b: string | null) {
  if (a === b) return null;
  if ((a?.length || 0) + (b?.length || 0) > 100000)
    return (
      <div className="columns">
        <textarea readOnly value={a || "—"} />
        <textarea readOnly value={b || "—"} />
      </div>
    );
  const parts = diffLines(a || "", b || "", { maxEditLength: 2000 }) || [
    { removed: true, added: false, value: a },
    { added: true, removed: false, value: b },
  ];
  return (
    <div className="columns">
      {[false, true].map((after) => (
        <pre key={String(after)} className="entry overflow-auto max-h-60">
          {after ? t("Стало", "After") : t("Было", "Before")}
          {"\n"}
          {parts
            .filter((p) => (after ? !p.removed : !p.added))
            .map((part, i) => (
              <span
                key={i}
                className={part.added ? "accent" : part.removed ? "danger" : ""}
              >
                {part.value}
              </span>
            ))}
        </pre>
      ))}
    </div>
  );
}
export function Disk({ center = false }: { center?: boolean }) {
  const { d, sys, busy } = use(),
    info = sys.info,
    path = sys.paths[1],
    p = d.profiles[d.index],
    accounts = info?.accounts || [],
    files = info?.files || [];
  const [state, S] = useState<Info>(),
    [plan, P] = useState<Request>(),
    [replace, R] = useState(false),
    [file, F] = useState(0),
    [saving, B] = useState(false),
    [note, N] = useState("");
  const available =
    desktop &&
    !!info?.dir &&
    (!d.paths[1] || path.toLowerCase() === d.paths[1].toLowerCase());
  const call = (op: string, r: object = {}) =>
    invoke<Info>("cfg", {
      path,
      request: { op, name: p.name, account: d.account, keep: d.keep, ...r },
    });
  useEffect(() => {
    S(undefined);
    P(undefined);
    if (available) call("status").then(S).catch(toast);
  }, [info, available]);
  async function review(req: Request) {
    try {
      if (req.text !== undefined) {
        const errors = invalid(req.text),
          keys = Object.entries(bindings(req.text))
            .filter(([, v]) => v.length > 1)
            .map(([k]) => k);
        if (errors.length || keys.length)
          throw Error(
            t(
              "Исправьте значения или дубли биндов",
              "Fix values or duplicate binds",
            ) +
              " · " +
              [...errors, ...keys].join(", "),
          );
      }
      S(await call("review", req));
      P(req);
    } catch (e) {
      toast(e);
    }
  }
  async function write(play = false) {
    if (!state || !plan || saving) return;
    B(true);
    try {
      const result = await call("write", {
        ...plan,
        expected: state.current,
        approved: state.next,
      });
      S(result);
      P(undefined);
      const cmd =
        plan.id || plan.replace ? "exec autoexec.cfg" : "exec vant.cfg";
      const note =
        t(
          "Запись проверена на диске. В игре выполните ",
          "Verified on disk. In game run ",
        ) +
        cmd +
        t(" или перезапустите CS2.", " or restart CS2.");
      const summary = plan.id
        ? t(
            "Копия восстановлена на диске. Настройки текущей сессии игры могут сохраниться.",
            "Backup restored to disk. Running game settings may persist.",
          )
        : note;
      N(summary);
      edit({ sync: new Date().toLocaleString() + " · " + p.name }, summary);
      if (play) await start(1);
    } catch (e) {
      toast(e);
    } finally {
      B(false);
    }
  }
  async function read(file: string) {
    try {
      const cfg = await invoke<string | null>("cfg", {
        path,
        request: { op: "read", file },
      });
      if (cfg == null) throw Error("CFG unavailable");
      if (
        file.toLowerCase() === "autoexec.cfg" &&
        cfg
          .split(/\r?\n/)
          .some((x) => x.trim().toLowerCase() === "exec vant.cfg // vant") &&
        state?.current[1] != null
      ) {
        add(profile("vant.cfg", state.current[1]));
        toast(t("Импортирован связанный vant.cfg", "Linked vant.cfg imported"));
        return;
      }
      add(profile(file, cfg));
      toast(t("Создан профиль", "Profile imported"));
    } catch (e) {
      toast(e);
    }
  }
  const list = state?.list || [];
  return (
    <div className="stack">
      {center && (
        <section className="stack">
          <div className="row spread">
            <h2>Steam / CS2</h2>
            <button disabled={busy || !desktop} onClick={() => scan()}>
              <RefreshCw />
              {t("Сканировать", "Rescan")}
            </button>
          </div>
          <div className="columns">
            <div className="stack">
              {[
                "Steam",
                "CS2",
                "appmanifest_730.acf",
                "CFG",
                "autoexec.cfg",
              ].map((l, i) => (
                <div key={i}>
                  <label>{l}</label>
                  <p>
                    {[
                      sys.paths[0],
                      path,
                      info?.manifest,
                      info?.dir,
                      state?.current[0] != null ? "✓" : "",
                    ][i] || "—"}
                  </p>
                </div>
              ))}
              <p>{info?.libs.join(" · ")}</p>
            </div>
            <div className="stack">
              <label>Steam ID · {sys.user || "—"}</label>
              <Select
                items={[t("Общий CFG", "Shared CFG"), ...accounts]}
                value={accounts.indexOf(d.account) + 1}
                on={(i) => {
                  const account = accounts[i - 1] || "";
                  const idx = d.accountProfiles[account] ?? d.index;
                  edit({ account, index: d.profiles[idx] ? idx : 0 });
                }}
              />
              <button
                disabled={!d.account || !accounts.includes(d.account)}
                onClick={async () => {
                  try {
                    const cfg = fromUser(
                      await invoke<Record<string, string>>("user_cfg", {
                        steam: sys.paths[0],
                        account: d.account,
                      }),
                    );
                    if (!cfg)
                      throw Error(
                        t(
                          "Поддерживаемые параметры VCFG не найдены",
                          "No supported VCFG entries",
                        ),
                      );
                    add(profile("Steam " + d.account, cfg));
                    toast(t("Создан профиль из VCFG", "VCFG profile created"));
                  } catch (e) {
                    toast(e);
                  }
                }}
              >
                {t(
                  "Импорт настроек аккаунта • slot 0",
                  "Import account settings • slot 0",
                )}
              </button>
              <p>
                {t(
                  "Профиль привязан к выбранному ID в VANT. autoexec.cfg общий для всей установки. Проверьте конфликты Steam Cloud.",
                  "VANT remembers the profile per ID. autoexec.cfg is shared across accounts. Check Steam Cloud conflicts.",
                )}
              </p>
              <strong>
                {p.name} ·{" "}
                {state?.writable
                  ? t("Запись доступна", "Writable")
                  : t("Доступ не подтверждён", "Access unconfirmed")}
              </strong>
              <p>
                {t("Последняя запись", "Last write")} · {d.sync || "—"}
              </p>
              {files.length > 0 && (
                <>
                  <Select items={files} value={file} on={F} />
                  <button onClick={() => read(files[file])}>
                    {t("Импорт CFG", "Import CFG")}
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      )}
      <div className="row wrap">
        {!center && (
          <button onClick={() => settings(2)}>
            <Database />
            CS2
          </button>
        )}
        <button disabled={!available} onClick={() => read("autoexec.cfg")}>
          {t("Импорт из CS2", "Import from CS2")}
        </button>
        <button
          className="primary"
          disabled={
            !available ||
            saving ||
            (!!d.account && !accounts.includes(d.account))
          }
          onClick={() => review({ text: p.cfg, replace })}
        >
          {t("Применить в CS2", "Apply to CS2")}
        </button>
        <Toggle
          label={t("Заменить autoexec", "Replace autoexec")}
          v={replace}
          on={R}
        />
        <button onClick={() => settings(7)}>
          <ShieldCheck />
          {t("Копии", "Backups")} · {list.length}
        </button>
      </div>
      <p>
        {note ||
          (!available
            ? t(
                "Прямая запись требует подключённой CS2 в Windows.",
                "Direct writes require a connected CS2 installation on Windows.",
              )
            : t(
                "Сохранено в VANT. Перед записью проверьте весь профиль. По умолчанию создаётся vant.cfg и подключается через autoexec.cfg.",
                "Saved in VANT. Review the entire profile before writing. Default uses vant.cfg linked from autoexec.cfg.",
              ))}
      </p>
      {center && (
        <section className="stack">
          <div className="row spread">
            <h3>{t("Резервные копии", "Backups")}</h3>
            <button
              disabled={!available}
              onClick={() => call("backup").then(S).catch(toast)}
            >
              {t("Создать копию", "Back up")}
            </button>
          </div>
          <label>
            {t("Хранить копий, включая первую", "Keep backups including first")}{" "}
            · {d.keep}
            <input
              type="range"
              min="2"
              max="50"
              value={d.keep}
              onChange={(e) => edit({ keep: +e.target.value })}
            />
          </label>
          {!list.length ? (
            <p>{t("Нет доступных копий", "No backups available")}</p>
          ) : (
            <div className="row wrap">
              {[list[0], list.at(-1)!].map((x, i) => (
                <button
                  disabled={x.invalid}
                  key={i}
                  onClick={() => review({ id: x.id })}
                >
                  {i
                    ? t("К исходной", "Original")
                    : t("Предыдущая", "Previous")}
                </button>
              ))}
            </div>
          )}
          {list.map((x) => (
            <div className="row wrap" key={x.id}>
              {x.invalid ? (
                <p className="danger">SHA-256 · {x.id} ×</p>
              ) : (
                <>
                  <p>
                    {new Date(x.date).toLocaleString()} · {x.account || "—"} ·{" "}
                    {x.name} · {x.size} B · SHA-256 ✓
                  </p>
                  <button onClick={() => review({ id: x.id })}>
                    {t("Сравнить", "Compare")}
                  </button>
                  <button
                    onClick={() =>
                      call("export", { id: x.id })
                        .then((y) =>
                          download(
                            "VANT-" + x.id + ".json",
                            JSON.stringify({ ...x, files: y.next }),
                          ),
                        )
                        .catch(toast)
                    }
                  >
                    ↓ JSON
                  </button>
                </>
              )}
            </div>
          ))}
        </section>
      )}
      {plan && state && (
        <Modal
          title={plan.id ? t("Восстановление", "Restore") : p.name}
          exit={() => P(undefined)}
        >
          <div className="stack mt-4">
            <p>
              {t(
                "Сначала будет сохранена резервная копия. Проверьте команды и закрытые редакторы. Статус CS2",
                "A backup will be created first. Review commands and close editors. CS2 status",
              )}{" "}
              ·{" "}
              {state.running === null
                ? "—"
                : state.running
                  ? t("Запущена", "Running")
                  : t("Закрыта", "Stopped")}
            </p>
            {state.current.map((s, i) => (
              <div key={i}>
                <strong>{i ? "vant.cfg" : "autoexec.cfg"}</strong>
                {compare(s, state.next[i]) || (
                  <p>{t("Без изменений", "Unchanged")}</p>
                )}
                {s !== null && state.next[i] === null && (
                  <p className="danger">
                    {t("Файл будет удалён", "File will be removed")}
                  </p>
                )}
              </div>
            ))}
            <button
              className="primary"
              disabled={
                !state.writable ||
                saving ||
                JSON.stringify(state.current) === JSON.stringify(state.next)
              }
              onClick={() => write()}
            >
              {t("Записать на диск", "Write to disk")}
            </button>
            {!plan.id && state.running === false && (
              <button
                disabled={!state.writable || saving}
                onClick={() => write(true)}
              >
                {t("Записать и запустить", "Write and launch")}
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
