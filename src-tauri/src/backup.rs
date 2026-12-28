use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
type R<T> = io::Result<T>;
fn bad(s: &str) -> io::Error {
    io::Error::other(s)
}
const MAX: u64 = 1_000_000;
pub fn read(p: &Path) -> R<Option<String>> {
    match fs::symlink_metadata(p) {
        Ok(m) if !m.is_file() || m.len() > MAX => Err(bad("Unsupported file or size > 1MB")),
        Ok(_) => {
            let s = fs::read_to_string(p)?;
            if s.contains('\0') {
                return Err(bad("Binary CFG"));
            }
            Ok(Some(s))
        }
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}
fn atomic(p: &Path, data: &[u8]) -> R<()> {
    let mut f = tempfile::NamedTempFile::new_in(p.parent().unwrap())?;
    f.write_all(data)?;
    f.as_file().sync_all()?;
    f.persist(p).map_err(|e| e.error)?;
    if fs::read(p)? != data {
        return Err(bad("Verification failed"));
    }
    Ok(())
}
const FILES: [&str; 2] = ["autoexec.cfg", "vant.cfg"];
pub fn state(dir: &Path) -> R<Value> {
    Ok(json!([
        read(&dir.join(FILES[0]))?,
        read(&dir.join(FILES[1]))?
    ]))
}
pub fn plan(old: &Value, s: &str, replace: bool) -> R<Value> {
    if s.trim().is_empty() || s.contains('\0') || s.contains('\u{fffd}') || s.len() > MAX as usize {
        return Err(bad("Invalid CFG"));
    }
    if s.lines().any(|l| {
        let v = l.trim().to_ascii_lowercase();
        v.starts_with("exec ") && ["autoexec", "vant"].iter().any(|x| v.contains(x))
    }) {
        return Err(bad("Recursive exec"));
    }
    if replace {
        return Ok(json!([s, old[1]]));
    }
    let mut auto = old[0].as_str().unwrap_or("").to_string();
    if !auto
        .lines()
        .any(|l| l.trim().eq_ignore_ascii_case("exec vant.cfg // VANT"))
    {
        auto.push_str("\r\nexec vant.cfg // VANT\r\n");
    }
    if auto.len() > MAX as usize {
        return Err(bad("autoexec too large"));
    }
    Ok(json!([auto, s]))
}
fn hash(data: &str) -> String {
    format!("{:x}", Sha256::digest(data.as_bytes()))
}
fn root(dir: &Path) -> PathBuf {
    dir.join("vant-backups")
}
fn index(dir: &Path) -> R<Vec<PathBuf>> {
    let mut list = vec![];
    let base = root(dir);
    if base.is_symlink() {
        return Err(bad("Backup link"));
    }
    if base.exists() {
        for e in fs::read_dir(base)? {
            let e = e?;
            let p = e.path();
            if e.file_type()?.is_file()
                && p.extension().is_some_and(|x| x == "json")
                && p.file_stem()
                    .and_then(|x| x.to_str())
                    .is_some_and(|x| x.len() == 19 && x.bytes().all(|c| c.is_ascii_digit()))
            {
                list.push(p)
            }
        }
    }
    list.sort();
    list.reverse();
    Ok(list)
}
fn unpack(p: &Path) -> R<Value> {
    if fs::metadata(p)?.len() > 14 * MAX {
        return Err(bad("Backup too large"));
    }
    let v: Value = serde_json::from_slice(&fs::read(p)?)?;
    if v["sha"] != hash(&v["data"].to_string()) {
        return Err(bad("SHA256 mismatch"));
    }
    Ok(v["data"].clone())
}
pub fn history(dir: &Path) -> R<Value> {
    let mut out = vec![];
    for p in index(dir)? {
        let mut v = unpack(&p).unwrap_or(json!({"invalid":true}));
        v["id"] = json!(p.file_stem().unwrap().to_string_lossy());
        v["size"] = json!(fs::metadata(&p)?.len());
        v.as_object_mut()
            .ok_or(bad("Backup format"))?
            .remove("files");
        out.push(v)
    }
    Ok(json!(out))
}
pub fn restore(dir: &Path, id: &str) -> R<Value> {
    let p = index(dir)?
        .into_iter()
        .find(|p| p.file_stem().unwrap() == id)
        .ok_or(bad("Backup missing"))?;
    let data = unpack(&p)?;
    let files = &data["files"];
    if !files.as_array().is_some_and(|arr| {
        arr.len() == 2
            && arr.iter().all(|x| {
                x.is_null()
                    || x.as_str()
                        .is_some_and(|s| s.len() <= MAX as usize && !s.contains('\0'))
            })
    }) {
        return Err(bad("Invalid backup"));
    }
    Ok(files.clone())
}
fn snapshot(dir: &Path, files: &Value, meta: &Value) -> R<()> {
    let base = root(dir);
    if base.is_symlink() {
        return Err(bad("Backup link"));
    }
    fs::create_dir_all(&base)?;
    let time = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    let p = base.join(format!("{}.json", time.as_nanos()));
    let data = json!({"files":files,"date":time.as_millis(),"account":meta["account"],"name":meta["name"]});
    let s = json!({"sha":hash(&data.to_string()),"data":data}).to_string();
    atomic(&p, s.as_bytes())?;
    unpack(&p)?;
    Ok(())
}
fn put(p: &Path, v: &Value) -> R<()> {
    if let Some(s) = v.as_str() {
        atomic(p, s.as_bytes())
    } else if v.is_null() {
        if p.exists() {
            fs::remove_file(p)?
        }
        Ok(())
    } else {
        Err(bad("Bad data"))
    }
}
pub fn commit(dir: &Path, old: &Value, next: &Value, meta: &Value) -> R<()> {
    if state(dir)? != *old {
        return Err(bad("CFG changed. Refresh comparison."));
    }
    snapshot(dir, old, meta)?;
    let mut written = Vec::<usize>::new();
    for i in [1, 0] {
        if next[i] == old[i] {
            continue;
        }
        let p = dir.join(FILES[i]);
        let result = (|| {
            if json!(read(&p)?) != old[i] {
                return Err(bad("File changed"));
            }
            put(&p, &next[i])
        })();
        if let Err(e) = result {
            for j in written {
                let path = dir.join(FILES[j]);
                if json!(read(&path)?) == next[j] {
                    put(&path, &old[j])?
                }
            }
            return Err(e);
        }
        written.push(i)
    }
    if state(dir)? != *next {
        return Err(bad("Disk conflict. Check backups."));
    }
    let all = index(dir)?;
    let keep = meta["keep"].as_u64().unwrap_or(12).clamp(2, 50) as usize;
    for p in all
        .iter()
        .skip(keep - 1)
        .take(all.len().saturating_sub(keep))
    {
        if unpack(p).is_ok() {
            let _ = fs::remove_file(p);
        }
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roundtrip() -> R<()> {
        let tmp = tempfile::tempdir()?;
        let dir = tmp.path().join("Игры 2");
        fs::create_dir(&dir)?;
        fs::write(dir.join("autoexec.cfg"), "// флаг\r\nfoo 1")?;
        let a = state(&dir)?;
        let b = plan(&a, "sensitivity 2", false)?;
        assert!(b[0].as_str().unwrap().starts_with("// флаг\r\nfoo 1"));
        assert_eq!(plan(&b, "sensitivity 2", false)?, b);
        commit(&dir, &a, &b, &Value::Null)?;
        assert!(commit(&dir, &a, &b, &Value::Null).is_err());
        let x = restore(&dir, history(&dir)?[0]["id"].as_str().unwrap())?;
        commit(&dir, &b, &x, &Value::Null)?;
        assert_eq!(state(&dir)?, a);
        Ok(())
    }
    #[test]
    fn broken() -> R<()> {
        let t = tempfile::tempdir()?;
        let d = t.path();
        let a = state(d)?;
        let b = plan(&a, "volume 1", true)?;
        fs::write(root(d), "blocked")?;
        assert!(commit(d, &a, &b, &Value::Null).is_err());
        assert_eq!(state(d)?, a);
        fs::write(d.join("autoexec.cfg"), [0, 255])?;
        assert!(state(d).is_err());
        Ok(())
    }
    #[test]
    fn integrity() -> R<()> {
        let t = tempfile::tempdir()?;
        snapshot(t.path(), &json!([null, null]), &Value::Null)?;
        let p = &index(t.path())?[0];
        fs::write(p, "{}")?;
        assert!(unpack(p).is_err());
        Ok(())
    }
}
#[cfg(test)]
mod fault_tests {
    use super::*;
    #[test]
    fn invalid_inputs_and_changes() {
        let original = json!(["user settings", null]);
        assert!(plan(&original, "exec vant.cfg", false).is_err());
        assert!(plan(&original, "abc\0", true).is_err());
        assert_eq!(
            plan(&original, "volume 1", true).unwrap(),
            json!(["volume 1", null])
        );
    }
    #[test]
    fn retention_keeps_first() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path();
        for i in 0..5 {
            let old = state(dir).unwrap();
            let next = plan(&old, &format!("// {}", i), false).unwrap();
            commit(dir, &old, &next, &json!({"keep":2})).unwrap();
        }
        let list = history(dir).unwrap();
        assert_eq!(list.as_array().unwrap().len(), 2);
        assert_eq!(
            restore(dir, list[1]["id"].as_str().unwrap()).unwrap(),
            json!([null, null])
        );
    }
    #[test]
    #[cfg(unix)]
    fn denied_write() {
        use std::os::unix::fs::PermissionsExt;
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path();
        let old = state(dir).unwrap();
        let next = plan(&old, "volume 0.2", false).unwrap();
        fs::set_permissions(dir, fs::Permissions::from_mode(0o500)).unwrap();
        let result = commit(dir, &old, &next, &Value::Null);
        fs::set_permissions(dir, fs::Permissions::from_mode(0o700)).unwrap();
        assert_eq!(result.unwrap_err().kind(), io::ErrorKind::PermissionDenied);
        assert_eq!(state(dir).unwrap(), old)
    }
}
