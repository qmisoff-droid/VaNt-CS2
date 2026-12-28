use std::path::Path;
pub fn args(flash: bool, map: Option<&str>) -> Result<Vec<String>, String> {
    let mut args = if flash || map.is_some() {
        vec!["-applaunch".into(), "730".into()]
    } else {
        vec!["steam://run/730".into()]
    };
    if let Some(name) = map {
        if flash
            || ![
                "mirage", "dust2", "inferno", "ancient", "nuke", "anubis", "overpass", "vertigo",
                "train",
            ]
            .contains(&name)
        {
            return Err("Invalid map".into());
        }
        args.extend(["+map".into(), format!("de_{name}")])
    }
    Ok(args)
}
pub fn ready(steam: &Path, cs: &Path, active: bool, repeat: bool) -> Result<(), String> {
    if repeat {
        return Err("Steam • duplicate launch".into());
    }
    if active {
        return Err("CS2 already running".into());
    }
    for (p, name) in [(steam, "steam.exe"), (cs, "cs2.exe")] {
        if !p.is_absolute()
            || !p.is_file()
            || !p
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .eq_ignore_ascii_case(name)
        {
            return Err(format!("Missing {name}"));
        }
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn once() {
        assert_eq!(args(true, None).unwrap(), ["-applaunch", "730"]);
        assert_eq!(args(false, None).unwrap(), ["steam://run/730"]);
        assert!(args(true, Some("dust2")).is_err());
        assert!(args(false, Some("mirage +exec anything")).is_err());
        assert_eq!(args(false, Some("dust2")).unwrap()[3], "de_dust2");
    }
    #[test]
    fn unavailable() {
        let tmp = tempfile::tempdir().unwrap();
        let steam = tmp.path().join("steam.exe");
        let cs = tmp.path().join("cs2.exe");
        assert!(ready(&steam, &cs, false, false).is_err());
        std::fs::write(&steam, "").unwrap();
        assert!(ready(&steam, &cs, false, false).is_err());
        std::fs::write(&cs, "").unwrap();
        assert!(ready(&steam, &cs, true, false).is_err());
        assert!(ready(&steam, &cs, false, true).is_err());
        assert!(ready(&steam, &cs, false, false).is_ok());
    }
}
