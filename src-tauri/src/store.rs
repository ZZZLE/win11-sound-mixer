//! Persistent configuration (JSON) for Mixero.

use crate::types::Config;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::RwLock;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct Store {
    path: PathBuf,
    backup_path: PathBuf,
    config: RwLock<Config>,
}

impl Store {
    /// Loads the configuration from `dir`.
    ///
    /// `legacy_dir` is the old per-identifier app-data directory. Older builds
    /// stored `config.json` there, which the NSIS uninstaller removes when the
    /// "delete app data" option is selected. On first start after an update the
    /// legacy config is migrated to `dir`, and a backup copy is kept for
    /// recovery from corrupt/partial writes.
    pub fn load(dir: &Path, legacy_dir: Option<&Path>) -> Self {
        let _ = fs::create_dir_all(dir);
        let path = dir.join("config.json");
        let backup_path = dir.join("config.backup.json");

        let legacy_path = legacy_dir
            .filter(|legacy| *legacy != dir)
            .map(|legacy| legacy.join("config.json"));

        let mut loaded: Option<(Config, &'static str)> = None;

        match fs::read_to_string(&path) {
            Ok(text) => match serde_json::from_str::<Config>(&text) {
                Ok(cfg) => loaded = Some((cfg, "current")),
                Err(err) => {
                    eprintln!(
                        "[mixero:config] failed to parse {}: {}",
                        path.display(),
                        err
                    );
                    let stamp = SystemTime::now()
                        .duration_since(UNIX_EPOCH)
                        .map(|d| d.as_secs())
                        .unwrap_or(0);
                    let corrupt = dir.join(format!("config.corrupt-{stamp}.json"));
                    let _ = fs::copy(&path, corrupt);
                }
            },
            Err(err) if err.kind() != std::io::ErrorKind::NotFound => {
                eprintln!(
                    "[mixero:config] failed to read {}: {}",
                    path.display(),
                    err
                );
            }
            Err(_) => {}
        }

        if loaded.is_none() {
            if let Ok(text) = fs::read_to_string(&backup_path) {
                if let Ok(cfg) = serde_json::from_str::<Config>(&text) {
                    loaded = Some((cfg, "backup"));
                }
            }
        }

        if loaded.is_none() {
            if let Some(legacy) = &legacy_path {
                if let Ok(text) = fs::read_to_string(legacy) {
                    match serde_json::from_str::<Config>(&text) {
                        Ok(cfg) => loaded = Some((cfg, "legacy")),
                        Err(err) => eprintln!(
                            "[mixero:config] failed to parse legacy config {}: {}",
                            legacy.display(),
                            err
                        ),
                    }
                }
            }
        }

        let mut migrated = false;
        let config = match loaded {
            Some((cfg, source)) => {
                migrated = source != "current";
                cfg
            }
            None => Config::default(),
        };

        let store = Self {
            path,
            backup_path,
            config: RwLock::new(config),
        };

        if migrated {
            let guard = store
                .config
                .read()
                .unwrap_or_else(|e| e.into_inner());
            store.persist(&guard);
        }
        store
    }

    pub fn get(&self) -> Config {
        self.config
            .read()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn update<T>(&self, f: impl FnOnce(&mut Config) -> T) -> T {
        let mut guard = self.config.write().unwrap_or_else(|e| e.into_inner());
        let out = f(&mut guard);
        self.persist(&guard);
        out
    }

    pub fn replace(&self, config: Config) {
        let mut guard = self.config.write().unwrap_or_else(|e| e.into_inner());
        *guard = config;
        self.persist(&guard);
    }

    fn persist(&self, config: &Config) {
        let Ok(json) = serde_json::to_string_pretty(config) else {
            return;
        };
        let tmp = self.path.with_extension("json.tmp");
        if fs::write(&tmp, &json).is_err() {
            return;
        }
        if fs::rename(&tmp, &self.path).is_err() {
            // Windows can transiently refuse the replace (e.g. antivirus/another
            // process reading the file); fall back to a direct copy write.
            if fs::write(&self.path, &json).is_err() {
                let _ = fs::remove_file(&tmp);
                return;
            }
            let _ = fs::remove_file(&tmp);
        }
        let _ = fs::write(&self.backup_path, json);
    }
}
