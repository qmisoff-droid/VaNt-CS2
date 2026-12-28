#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::{
    path::{Path, PathBuf},
    process::Command,
    sync::Mutex,
};
use tauri::{
    tray::{TrayIconBuilder, TrayIconEvent},
    Manager,
};
type ResultOf<T> = Result<T, String>;
#[cfg(windows)]
fn hidden(cmd: &mut Command) {
    use std::os::windows::process::CommandExt;
    cmd.creation_flags(0x08000000);
}
#[cfg(not(windows))]
fn hidden(_: &mut Command) {}
#[tauri::command]
async fn scan(paths: [String; 3], full: bool) -> ResultOf<serde_json::Value> {
    let mut c = Command::new("powershell.exe");
    hidden(&mut c);
    let out = c
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            include_str!("detect.ps1"),
        ])
        .env("V_STEAM", &paths[0])
        .env("V_CS", &paths[1])
        .env("V_AC", &paths[2])
        .env("V_FULL", if full { "1" } else { "0" })
        .output()
        .map_err(|e| e.to_string())?;
    let mut data: serde_json::Value =
        serde_json::from_slice(&out.stdout).map_err(|e| e.to_string())?;
    let steam = data["paths"][0].as_str().unwrap_or("").to_string();
    let info = discovery::find(Path::new(&steam), Path::new(&paths[1]));
    data["paths"][1] = info["game"].clone();
    flash::remember(&steam, info["game"].as_str().unwrap_or(""));
    data["info"] = info;
    Ok(data)
}
fn check(p: &Path, names: &[&str]) -> ResultOf<()> {
    if !p.is_absolute()
        || !p.is_file()
        || !names.iter().any(|n| {
            p.file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .eq_ignore_ascii_case(n)
        })
    {
        return Err("Invalid executable path".into());
    }
    Ok(())
}
#[tauri::command]
fn launch(index: u8, path: String) -> ResultOf<()> {
    let p = Path::new(&path);
    let mut c = match index {
        0 | 2 => {
            if index == 0 {
                check(p, &["steam.exe"])?
            } else {
                check(p, &["faceitclient.exe", "faceitac.exe"])?
            }
            let mut c = Command::new(p);
            c.current_dir(p.parent().unwrap());
            c
        }
        1 => {
            check(p, &["cs2.exe"])?;
            let mut c = Command::new("explorer.exe");
            c.arg("steam://run/730");
            c
        }
        _ => return Err("Invalid target".into()),
    };
    c.spawn().map(|_| ()).map_err(|e| e.to_string())
}
mod backup;
mod discovery;
mod flash;
mod launch_plan;
#[tauri::command]
fn user_cfg(steam: String, account: String) -> ResultOf<Value> {
    check(Path::new(&steam), &["steam.exe"])?;
    discovery::account_data(Path::new(&steam), &account).map_err(|e| e.to_string())
}
use flash::{play, shortcut};
use serde_json::{json, Value};
use tauri::{
    menu::{Menu, MenuItem},
    Emitter,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
static LOCK: Mutex<()> = Mutex::new(());
#[tauri::command]
fn cfg(path: String, request: Value) -> ResultOf<Value> {
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    let exe = PathBuf::from(path);
    check(&exe, &["cs2.exe"])?;
    let dir = exe.ancestors().nth(3).ok_or("CS2 path")?.join("csgo/cfg");
    if !dir.is_dir() || dir.is_symlink() {
        return Err("csgo/cfg unavailable".into());
    }
    disk(&dir, request).map_err(|e| e.to_string())
}
fn disk(dir: &Path, r: Value) -> std::io::Result<Value> {
    use backup::*;
    let op = r["op"].as_str().unwrap_or("");
    if op == "practice" {
        let minutes = r["minutes"].as_u64().unwrap_or(30).clamp(1, 60);
        let bots = r["bots"].as_u64().unwrap_or(0).min(9);
        let buy = u8::from(r["buy"] == true);
        let ammo = u8::from(r["ammo"] == true);
        let trail = u8::from(r["trail"] == true);
        let cfg=format!("// VANT - local practice only\r\nsv_cheats 1\r\nmp_freezetime 0\r\nmp_roundtime_defuse {minutes}\r\nmp_maxmoney 60000\r\nmp_startmoney 60000\r\nmp_buytime 3600\r\nmp_buy_anywhere {buy}\r\nsv_infinite_ammo {ammo}\r\nsv_grenade_trajectory_prac_pipreview {trail}\r\nsv_grenade_trajectory_prac_trailtime {}\r\nbot_kick\r\n{}mp_restartgame 1\r\n",trail*8,"bot_add\r\n".repeat(bots as usize));
        use sha2::{Digest, Sha256};
        use std::io::Write;
        let name = format!("vant_practice_{:x}", Sha256::digest(cfg.as_bytes()));
        let base = &name[..24];
        let dest = dir.join(format!("{base}.cfg"));
        if !dest.exists() {
            let mut f = tempfile::NamedTempFile::new_in(dir)?;
            f.write_all(cfg.as_bytes())?;
            f.as_file().sync_all()?;
            f.persist_noclobber(&dest).map_err(|e| e.error)?;
        }
        if read(&dest)?.as_deref() != Some(cfg.as_str()) {
            return Err(std::io::Error::other("Practice file conflict"));
        }
        return Ok(json!(format!("exec {base}")));
    }
    if op == "read" {
        let file = r["file"].as_str().unwrap_or("");
        if file.contains(['\\', '/', ':']) || !file.to_lowercase().ends_with(".cfg") {
            return Err(std::io::Error::other("Invalid filename"));
        }
        return Ok(json!(read(&dir.join(file))?));
    }
    let current = state(dir)?;
    let next = if let Some(id) = r["id"].as_str() {
        restore(dir, id)?
    } else if let Some(text) = r["text"].as_str() {
        plan(&current, text, r["replace"] == true)?
    } else {
        current.clone()
    };
    if op == "write" {
        if current != r["expected"] || next != r["approved"] {
            return Err(std::io::Error::other("Disk or preview changed"));
        }
        commit(dir, &current, &next, &r)?;
    }
    if op == "backup" {
        commit(dir, &current, &current, &r)?
    }
    let writable = tempfile::NamedTempFile::new_in(dir).is_ok();
    Ok(
        json!({"current":state(dir)?,"next":next,"list":history(dir)?,"writable":writable,"running":flash::running().ok()}),
    )
}
#[tauri::command]
fn hotkey(app: tauri::AppHandle, key: String) -> ResultOf<()> {
    let sc = app.global_shortcut();
    sc.unregister_all().map_err(|e| e.to_string())?;
    if !key.is_empty() {
        if !key.contains('+') {
            return Err("Use Ctrl+Alt+KeyF".into());
        }
        sc.on_shortcut(key.as_str(), |app, _, ev| {
            if ev.state == ShortcutState::Pressed {
                let _ = app.emit("flash-launch", ());
            }
        })
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn browse(url: String) -> ResultOf<()> {
    if !(url == "https://csnades.gg/"
        || url == "https://www.faceit.com/"
        || url.starts_with("https://steamcommunity.com/sharedfiles/")
        || url.starts_with("https://steamcommunity.com/workshop/"))
        || url.chars().any(|c| c.is_whitespace() || c == '"')
    {
        return Err("Invalid URL".into());
    }
    Command::new("explorer.exe")
        .arg(url)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
fn main() {
    if std::env::args().nth(1).as_deref() == Some("--flash") && flash::quick().is_ok() {
        return;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::SIZE
                        | tauri_plugin_window_state::StateFlags::POSITION
                        | tauri_plugin_window_state::StateFlags::MAXIMIZED,
                )
                .build(),
        )
        .setup(|app| {
            let item = MenuItem::with_id(app, "flash", "VANT Flash Launch", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&item])?;
            TrayIconBuilder::new()
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| {
                    if event.id.as_ref() == "flash" {
                        let _ = app.emit("flash-launch", ());
                    }
                })
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("VANT")
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: tauri::tray::MouseButton::Left,
                        ..
                    } = event
                    {
                        if let Some(w) = tray.app_handle().get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                        }
                    }
                })
                .build(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            user_cfg, scan, launch, cfg, browse, play, shortcut, hotkey
        ])
        .run(tauri::generate_context!())
        .expect("VANT");
}
