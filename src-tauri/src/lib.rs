mod audio;
use audio::DesktopAudio;
use tauri::{webview::PageLoadEvent, State};

#[tauri::command]
async fn desktop_audio_configure(audio: State<'_, DesktopAudio>, music: bool, track: String, music_volume: f32) -> Result<(), String> {
    let audio = audio.inner().clone();
    tauri::async_runtime::spawn_blocking(move || audio.configure(music, track, music_volume))
        .await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn desktop_audio_play(audio: State<'_, DesktopAudio>, event: String, volume: f32) -> Result<(), String> {
    let audio = audio.inner().clone();
    tauri::async_runtime::spawn_blocking(move || audio.play(event, volume))
        .await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn desktop_audio_stop(audio: State<'_, DesktopAudio>) { audio.stop() }

// Executado somente quando o teste de abertura é solicitado pelo terminal.
#[tauri::command]
fn desktop_smoke_report(app: tauri::AppHandle, report: String, success: bool) {
    if std::env::var_os("XADREZ_DESKTOP_SMOKE").is_some() {
        println!("XADREZ_DESKTOP_SMOKE {report}");
        app.exit(if success { 0 } else { 1 });
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(DesktopAudio::default())
        .invoke_handler(tauri::generate_handler![desktop_smoke_report, desktop_audio_configure, desktop_audio_play, desktop_audio_stop])
        .on_page_load(|webview, payload| {
            if std::env::var_os("XADREZ_DESKTOP_SMOKE").is_some()
                && payload.event() == PageLoadEvent::Finished
            {
                let _ = webview.eval(include_str!("../smoke-test.js"));
            }
        })
        .run(tauri::generate_context!())
        .expect("Não foi possível iniciar o Xadrez 3D");
}
