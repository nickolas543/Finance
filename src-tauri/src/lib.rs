/// Las versiones anteriores dejaban una copia web que mostraba la app vieja justo después de actualizar.
/// Se quita antes de abrir la ventana. No toca los datos del usuario.
#[cfg(windows)]
fn drop_stale_web_copy() {
  let base = std::env::var_os("WEBVIEW2_USER_DATA_FOLDER")
    .map(std::path::PathBuf::from)
    .or_else(|| std::env::var_os("LOCALAPPDATA").map(|p| std::path::Path::new(&p).join("pe.finanzasclaras.app")));
  if let Some(base) = base {
    let profile = base.join("EBWebView").join("Default");
    let old = profile.join("Service Worker");
    let trash = profile.join("Service Worker.old");
    let _ = std::fs::remove_dir_all(&trash);
    // Renombrar falla entero si otra ventana la está usando; así nunca queda a medio borrar.
    if std::fs::rename(&old, &trash).is_ok() {
      let _ = std::fs::remove_dir_all(&trash);
    }
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  #[cfg(windows)]
  drop_stale_web_copy();

  tauri::Builder::default()
    .plugin(tauri_plugin_notification::init())
    .plugin(tauri_plugin_opener::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
