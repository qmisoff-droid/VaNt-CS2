use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
};
fn pairs(path: &Path, key: &str) -> Vec<String> {
    if fs::metadata(path).map_or(true, |m| m.len() > 4_000_000) {
        return vec![];
    }
    fs::read_to_string(path)
        .unwrap_or_default()
        .lines()
        .filter_map(|line| {
            let mut q = line.split('"');
            q.next()?;
            let k = q.next()?;
            q.next()?;
            let val = q.next()?;
            if k.eq_ignore_ascii_case(key) {
                Some(val.replace("\\\\", "\\"))
            } else {
                None
            }
        })
        .collect()
}
pub fn find(steam: &Path, manual: &Path) -> Value {
    let mut libs = vec![];
    let mut users = vec![];
    let mut game = PathBuf::new();
    let mut manifest = PathBuf::new();
    if steam.is_file() {
        if let Some(root) = steam.parent() {
            libs.push(root.to_path_buf());
            for path in pairs(&root.join("steamapps/libraryfolders.vdf"), "path") {
                let p = PathBuf::from(path);
                if p.is_absolute() && !libs.contains(&p) {
                    libs.push(p)
                }
            }
            for e in fs::read_dir(root.join("userdata"))
                .into_iter()
                .flatten()
                .flatten()
            {
                let id = e.file_name().to_string_lossy().to_string();
                if id.parse::<u32>().is_ok() && e.path().is_dir() && id != "0" {
                    users.push(id)
                }
            }
        }
    }
    if manual.is_file() {
        game = manual.into()
    }
    for lib in &libs {
        let acf = lib.join("steamapps/appmanifest_730.acf");
        let dir = pairs(&acf, "installdir")
            .into_iter()
            .next()
            .unwrap_or_else(|| "Counter-Strike Global Offensive".into());
        if !matches!(
            Path::new(&dir).components().collect::<Vec<_>>().as_slice(),
            [std::path::Component::Normal(_)]
        ) {
            continue;
        }
        let exe = lib
            .join("steamapps/common")
            .join(dir)
            .join("game/bin/win64/cs2.exe");
        if exe.is_file() && (game.as_os_str().is_empty() || game == exe) {
            game = exe;
            if acf.is_file() {
                manifest = acf
            }
            break;
        }
    }
    users.sort();
    let cfg = game
        .ancestors()
        .nth(3)
        .map(|p| p.join("csgo/cfg"))
        .filter(|p| p.is_dir());
    let mut files = vec![];
    if let Some(dir) = &cfg {
        for e in fs::read_dir(dir).into_iter().flatten().flatten() {
            let name = e.file_name().to_string_lossy().to_string();
            if name.to_lowercase().ends_with(".cfg") && e.path().is_file() {
                files.push(name)
            }
        }
    }
    files.sort();
    json!({"game":game,"libs":libs,"accounts":users,"manifest":manifest,"dir":cfg,"files":files})
}
pub fn account_data(steam: &Path, account: &str) -> std::io::Result<Value> {
    if !steam.is_file()
        || account.parse::<u32>().is_err()
        || !account.bytes().all(|n| n.is_ascii_digit())
    {
        return Err(std::io::Error::other("Steam ID"));
    }
    let path = steam
        .parent()
        .unwrap()
        .join("userdata")
        .join(account)
        .join("730/local/cfg");
    let mut out = json!({});
    for entry in fs::read_dir(path)? {
        let file = entry?;
        let name = file.file_name().to_string_lossy().to_lowercase();
        if name == "cs2_user_keys_0_slot0.vcfg" || name == "cs2_user_convars_0_slot0.vcfg" {
            out[name] = json!(crate::backup::read(&file.path())?);
        }
    }
    Ok(out)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn no_steam() {
        assert_eq!(find(Path::new(""), Path::new(""))["game"], "")
    }
    #[test]
    fn other_disk() {
        let t = tempfile::tempdir().unwrap();
        let root = t.path();
        let steam = root.join("steam.exe");
        fs::write(&steam, "").unwrap();
        let lib = root.join("Игры 2");
        fs::create_dir_all(root.join("steamapps")).unwrap();
        fs::create_dir_all(root.join("userdata/456")).unwrap();
        fs::write(
            root.join("steamapps/libraryfolders.vdf"),
            format!("\"path\" \"{}\"", lib.display()),
        )
        .unwrap();
        assert_eq!(find(&steam, Path::new(""))["game"], "");
        let bin = lib.join("steamapps/common/Игра/game/bin/win64");
        fs::create_dir_all(&bin).unwrap();
        fs::write(
            lib.join("steamapps/appmanifest_730.acf"),
            "\"installdir\" \"Игра\"",
        )
        .unwrap();
        let exe = bin.join("cs2.exe");
        fs::write(&exe, "").unwrap();
        let data = find(&steam, Path::new(""));
        assert_eq!(data["game"], json!(exe));
        assert_eq!(data["accounts"][0], "456")
    }
}
