/// Set by the AppImage runtime to the path of the running `.AppImage` file.
const APPIMAGE_ENV: &str = "APPIMAGE";

/// On Linux only the AppImage bundle can replace itself; `.deb` / `.rpm`
/// installs are owned by the system package manager.
fn supports_self_update(os: &str, appimage_path: Option<&str>) -> bool {
    match os {
        "linux" => appimage_path.is_some_and(|path| !path.is_empty()),
        _ => true,
    }
}

/// Whether the in-app updater can install updates for this installation.
#[tauri::command]
pub fn updater_supported() -> bool {
    let appimage_path = std::env::var(APPIMAGE_ENV).ok();
    supports_self_update(std::env::consts::OS, appimage_path.as_deref())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_and_macos_always_support_self_update() {
        assert!(supports_self_update("windows", None));
        assert!(supports_self_update("macos", None));
    }

    #[test]
    fn linux_appimage_supports_self_update() {
        assert!(supports_self_update(
            "linux",
            Some("/home/user/Kryptally.AppImage")
        ));
    }

    #[test]
    fn linux_package_install_does_not_support_self_update() {
        assert!(!supports_self_update("linux", None));
        assert!(!supports_self_update("linux", Some("")));
    }
}
