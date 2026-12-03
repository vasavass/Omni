use std::fs::{self, OpenOptions};
use std::net::{SocketAddr, TcpStream, ToSocketAddrs};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

/// Shared native shell runtime configuration and managed sidecar processes.
pub struct AppState {
    pub close_to_tray: AtomicBool,
    pub children: Mutex<Vec<Child>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            close_to_tray: AtomicBool::new(true),
            children: Mutex::new(Vec::new()),
        }
    }
}

fn is_local_port_open(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&addr, Duration::from_millis(250)).is_ok()
}

fn resolve_omni_data_dir() -> PathBuf {
    let dir = if let Ok(app_data) = std::env::var("APPDATA") {
        if !app_data.trim().is_empty() {
            PathBuf::from(app_data).join("OMNI")
        } else {
            PathBuf::from(".").join(".omni")
        }
    } else if let Ok(home) = std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")) {
        PathBuf::from(home).join(".omni")
    } else {
        PathBuf::from(".").join(".omni")
    };
    let _ = fs::create_dir_all(&dir);
    dir
}

fn resolve_resources_root(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(res_dir) = app.path().resource_dir() {
        let nested = res_dir.join("resources");
        if nested.join("jarvis-core.jar").exists() {
            return Some(nested);
        }
        if res_dir.join("jarvis-core.jar").exists() {
            return Some(res_dir);
        }
    }

    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            let nested = exe_dir.join("resources");
            if nested.join("jarvis-core.jar").exists() {
                return Some(nested);
            }
            if exe_dir.join("jarvis-core.jar").exists() {
                return Some(exe_dir.to_path_buf());
            }
        }
    }

    None
}

fn open_log_stdio(path: &PathBuf) -> (Stdio, Stdio) {
    match OpenOptions::new().create(true).write(true).truncate(true).open(path) {
        Ok(file) => match file.try_clone() {
            Ok(err_file) => (Stdio::from(file), Stdio::from(err_file)),
            Err(_) => (Stdio::from(file), Stdio::null()),
        },
        Err(_) => (Stdio::null(), Stdio::null()),
    }
}

fn spawn_bundled_services(app: &AppHandle) {
    let Some(resources_root) = resolve_resources_root(app) else {
        return;
    };

    let data_dir = resolve_omni_data_dir();
    let mut spawned: Vec<Child> = Vec::new();

    // 1. Start bundled Java Core (:8080) via omni-jre if not already running
    if !is_local_port_open(8080) {
        let jar_path = resources_root.join("jarvis-core.jar");
        if jar_path.exists() {
            let bundled_java = resources_root
                .join("omni-jre")
                .join("bin")
                .join(if cfg!(windows) { "java.exe" } else { "java" });
            let java_cmd = if bundled_java.exists() {
                bundled_java
            } else {
                PathBuf::from("java")
            };

            let (stdout, stderr) = open_log_stdio(&data_dir.join("jarvis-core.log"));
            let mut cmd = Command::new(java_cmd);
            cmd.arg("-Dfile.encoding=UTF-8")
                .arg("-jar")
                .arg(&jar_path)
                .current_dir(&data_dir)
                .stdout(stdout)
                .stderr(stderr);

            let current_path = std::env::var_os("PATH").unwrap_or_default();
            let mut paths = vec![resources_root.clone()];
            paths.extend(std::env::split_paths(&current_path));
            if let Ok(joined) = std::env::join_paths(paths) {
                cmd.env("PATH", joined);
            }

            #[cfg(target_os = "windows")]
            cmd.creation_flags(CREATE_NO_WINDOW);

            match cmd.spawn() {
                Ok(child) => spawned.push(child),
                Err(err) => eprintln!("[OMNI] Failed to spawn jarvis-core.jar: {err}"),
            }
        }
    }

    // 2. Start bundled C++ Voice Engine (:5000) if not already running
    if !is_local_port_open(5000) {
        let voice_dir = resources_root.join("voice-engine");
        let voice_exe = voice_dir.join(if cfg!(windows) {
            "jarvis_voice.exe"
        } else {
            "jarvis_voice"
        });

        if voice_exe.exists() {
            let (stdout, stderr) = open_log_stdio(&data_dir.join("voice-engine.log"));
            let mut cmd = Command::new(&voice_exe);
            cmd.current_dir(&voice_dir).stdout(stdout).stderr(stderr);

            #[cfg(target_os = "windows")]
            cmd.creation_flags(CREATE_NO_WINDOW);

            match cmd.spawn() {
                Ok(child) => spawned.push(child),
                Err(err) => eprintln!("[OMNI] Failed to spawn jarvis_voice: {err}"),
            }
        }
    }

    if !spawned.is_empty() {
        let state = app.state::<AppState>();
        if let Ok(mut guard) = state.children.lock() {
            guard.extend(spawned);
        };
    }
}

fn stop_bundled_services(app: &AppHandle) {
    let state = app.state::<AppState>();
    let Ok(mut guard) = state.children.lock() else {
        return;
    };
    for mut child in guard.drain(..) {
        let _ = child.kill();
        let _ = child.wait();
    }
}

/// Restore, unminimize, focus the main window, and tell the React UI to focus the command box.
fn show_and_focus_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
        let _ = app.emit("omni://focus-command", ());
    }
}

#[tauri::command]
fn window_minimize(window: tauri::Window) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_toggle_maximize(window: tauri::Window) -> Result<(), String> {
    let is_maximized = window.is_maximized().map_err(|e| e.to_string())?;
    if is_maximized {
        window.unmaximize().map_err(|e| e.to_string())
    } else {
        window.maximize().map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn window_hide_to_tray(window: tauri::Window) -> Result<(), String> {
    window.hide().map_err(|e| e.to_string())
}

#[tauri::command]
fn set_close_to_tray(state: State<'_, AppState>, enabled: bool) -> Result<(), String> {
    state.close_to_tray.store(enabled, Ordering::Relaxed);
    Ok(())
}

/// Non-blocking TCP socket health probe so frontend daemon polling never faces CORS restrictions.
#[tauri::command]
async fn check_service_health(host: String, port: u16) -> bool {
    tauri::async_runtime::spawn_blocking(move || {
        let target = format!("{}:{}", host, port);
        let timeout = Duration::from_millis(450);
        match target.to_socket_addrs() {
            Ok(addrs) => {
                for addr in addrs {
                    if TcpStream::connect_timeout(&addr, timeout).is_ok() {
                        return true;
                    }
                }
                false
            }
            Err(_) => false,
        }
    })
    .await
    .unwrap_or(false)
}

#[tauri::command]
async fn pick_executable_file() -> Option<String> {
    tauri::async_runtime::spawn_blocking(|| {
        #[cfg(target_os = "windows")]
        {
            let script = "Add-Type -AssemblyName System.Windows.Forms; \
                $dlg = New-Object System.Windows.Forms.OpenFileDialog; \
                $dlg.Filter = 'Programs (*.exe;*.bat;*.cmd)|*.exe;*.bat;*.cmd|All files (*.*)|*.*'; \
                $dlg.Title = 'Select Program for Jarvis Whitelist'; \
                if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { \
                    [Console]::Out.Write($dlg.FileName) \
                }";
            let mut cmd = Command::new("powershell.exe");
            cmd.args(["-NoProfile", "-STA", "-Command", script])
                .creation_flags(CREATE_NO_WINDOW);
            if let Ok(output) = cmd.output() {
                if output.status.success() {
                    let chosen = String::from_utf8_lossy(&output.stdout).trim().to_string();
                    if !chosen.is_empty() {
                        return Some(chosen);
                    }
                }
            }
            None
        }
        #[cfg(not(target_os = "windows"))]
        {
            None
        }
    })
    .await
    .unwrap_or(None)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(AppState::default())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            window_minimize,
            window_toggle_maximize,
            window_hide_to_tray,
            set_close_to_tray,
            check_service_health,
            pick_executable_file
        ])
        .setup(|app| {
            spawn_bundled_services(app.handle());

            // System Tray menu: Show OMNI, Wake / Interrupt Jarvis, Quit
            let show_item = MenuItem::with_id(app, "show_omni", "Show OMNI", true, None::<&str>)?;
            let wake_item = MenuItem::with_id(
                app,
                "wake_jarvis",
                "Wake / Interrupt Jarvis",
                true,
                None::<&str>,
            )?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &wake_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&tray_menu)
                .tooltip("OMNI v0.1.0-beta")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show_omni" => show_and_focus_main(app),
                    "wake_jarvis" => {
                        show_and_focus_main(app);
                        let _ = app.emit("omni://wake-jarvis", ());
                    }
                    "quit" => {
                        stop_bundled_services(app);
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_and_focus_main(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            tray_builder.build(app)?;

            // Global Hotkey: Alt+Space toggles/focuses the OMNI window and focuses the command input
            let alt_space = Shortcut::new(Some(Modifiers::ALT), Code::Space);
            if let Err(err) =
                app.global_shortcut()
                    .on_shortcut(alt_space, |app_handle, _shortcut, event| {
                        if event.state() != ShortcutState::Pressed {
                            return;
                        }
                        if let Some(window) = app_handle.get_webview_window("main") {
                            let visible = window.is_visible().unwrap_or(false);
                            let minimized = window.is_minimized().unwrap_or(false);
                            let focused = window.is_focused().unwrap_or(false);
                            if visible && !minimized && focused {
                                let _ = window.hide();
                            } else {
                                show_and_focus_main(app_handle);
                            }
                        }
                    })
            {
                eprintln!("[OMNI] Failed to register Alt+Space shortcut: {err}");
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let state = window.app_handle().state::<AppState>();
                if state.close_to_tray.load(Ordering::Relaxed) {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building OMNI Desktop");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            stop_bundled_services(app_handle);
        }
    });
}
