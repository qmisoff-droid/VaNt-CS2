use super::{check, hidden, ResultOf};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    process::Command,
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter};
use windows_sys::Win32::{
    Foundation::{CloseHandle, HWND, INVALID_HANDLE_VALUE, LPARAM},
    System::Diagnostics::ToolHelp::*,
    UI::WindowsAndMessaging::*,
};
static LAST: Mutex<Option<Instant>> = Mutex::new(None);
fn processes() -> ResultOf<(bool, u32)> {
    // Only process names and IDs from the Windows process list.
    unsafe {
        let h = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if h == INVALID_HANDLE_VALUE {
            return Err("Process list unavailable".into());
        }
        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        let mut ok = Process32FirstW(h, &mut entry);
        let mut steam = false;
        let mut cs = 0;
        while ok != 0 {
            let s = String::from_utf16_lossy(&entry.szExeFile);
            let name = s.split('\0').next().unwrap_or("");
            if name.eq_ignore_ascii_case("steam.exe") {
                steam = true
            }
            if name.eq_ignore_ascii_case("cs2.exe") {
                cs = entry.th32ProcessID
            }
            ok = Process32NextW(h, &mut entry)
        }
        CloseHandle(h);
        Ok((steam, cs))
    }
}
pub fn running() -> ResultOf<bool> {
    Ok(processes()?.1 != 0)
}
unsafe extern "system" fn window(hwnd: HWND, param: LPARAM) -> i32 {
    let mut pid = 0;
    GetWindowThreadProcessId(hwnd, &mut pid);
    let query = &mut *(param as *mut [u32; 2]);
    if pid == query[0] && IsWindowVisible(hwnd) != 0 && GetWindowTextLengthW(hwnd) > 0 {
        query[1] = 1;
        return 0;
    }
    1
}
fn cache() -> ResultOf<PathBuf> {
    let root =
        PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("LOCALAPPDATA")?).join("app.vant.cs2");
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    Ok(root.join("flash.json"))
}
pub fn remember(steam: &str, game: &str) {
    if check(Path::new(steam), &["steam.exe"]).is_ok()
        && check(Path::new(game), &["cs2.exe"]).is_ok()
    {
        if let Ok(p) = cache() {
            let _ = fs::write(p, json!([steam, game]).to_string());
        }
    }
}
pub fn quick() -> ResultOf<()> {
    let data = fs::read(cache()?).map_err(|e| e.to_string())?;
    let paths: [String; 2] = serde_json::from_slice(&data).map_err(|e| e.to_string())?;
    run(None, paths, true, 0, None, 0).map(|_| ())
}
pub fn run(
    app: Option<AppHandle>,
    paths: [String; 2],
    flash: bool,
    id: u64,
    map: Option<String>,
    offset: u64,
) -> ResultOf<Value> {
    let start = Instant::now();
    let mut last = LAST.lock().map_err(|e| e.to_string())?;
    let p = Path::new(&paths[0]);
    let (steam, pid) = processes()?;
    crate::launch_plan::ready(
        p,
        Path::new(&paths[1]),
        pid != 0,
        last.is_some_and(|v| v.elapsed() < Duration::from_secs(12)),
    )?;
    let mut c = Command::new(p);
    c.current_dir(p.parent().unwrap())
        .args(crate::launch_plan::args(flash, map.as_deref())?);
    c.spawn().map_err(|e| e.to_string())?;
    *last = Some(start);
    let sent = start.elapsed().as_millis();
    if let Some(app) = app {
        std::thread::spawn(move || {
            let mut observed = None;
            for _ in 0..180 {
                std::thread::sleep(Duration::from_millis(500));
                if LAST.lock().ok().and_then(|v| *v) != Some(start) {
                    break;
                }
                let Ok((_, pid)) = processes() else { break };
                if pid == 0 {
                    if observed.is_some() {
                        break;
                    }
                    continue;
                }
                if observed.is_none() {
                    observed = Some(start.elapsed().as_millis() + offset as u128);
                    let _ = app.emit("bench", json!({"id":id,"process":observed}));
                }
                let mut a = [pid, 0];
                unsafe {
                    EnumWindows(Some(window), &mut a as *mut _ as LPARAM);
                }
                if a[1] == 1 {
                    let _ = app.emit(
                        "bench",
                        json!({"id":id,"window":start.elapsed().as_millis()+offset as u128}),
                    );
                    break;
                }
            }
        });
    }
    Ok(json!({"steam":steam,"sent":sent}))
}
#[tauri::command]
pub fn play(
    app: AppHandle,
    paths: [String; 2],
    flash: bool,
    id: u64,
    map: Option<String>,
    offset: u64,
) -> ResultOf<Value> {
    run(Some(app), paths, flash, id, map, offset)
}
#[tauri::command]
pub fn shortcut(mode: String) -> ResultOf<()> {
    let mut c = Command::new("powershell.exe");
    hidden(&mut c);
    if !["flash", "startup", "remove"].contains(&mode.as_str()) {
        return Err("Invalid shortcut".into());
    }
    let out=c.env("V_EXE",std::env::current_exe().map_err(|e|e.to_string())?).env("V_MODE",mode).args(["-NoProfile","-NonInteractive","-Command",r#"
$ErrorActionPreference='Stop'
$p=Join-Path ([Environment]::GetFolderPath('Startup')) 'VANT.lnk'
if($env:V_MODE -eq 'remove'){if(Test-Path -LiteralPath $p){Remove-Item -LiteralPath $p};exit}
if($env:V_MODE -eq 'flash'){$p=Join-Path ([Environment]::GetFolderPath('Desktop')) 'VANT Flash Launch.lnk'}
$s=(New-Object -ComObject WScript.Shell).CreateShortcut($p)
$s.TargetPath=$env:V_EXE
if($env:V_MODE -eq 'flash'){$s.Arguments='--flash'}
$s.Save()"#]).status().map_err(|e|e.to_string())?;
    if out.success() {
        Ok(())
    } else {
        Err("Shortcut unavailable".into())
    }
}
