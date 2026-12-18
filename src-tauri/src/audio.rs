use libloading::Library;
use std::ffi::{c_char, c_int, c_void, CString};
use std::sync::{mpsc, Arc, Mutex};
use std::time::Duration;

const RATE: u32 = 22_050;
const BLOCK: usize = 512;

#[repr(C)]
struct SampleSpec {
    format: c_int,
    rate: u32,
    channels: u8,
}

#[repr(C)]
struct BufferAttr {
    maxlength: u32,
    tlength: u32,
    prebuf: u32,
    minreq: u32,
    fragsize: u32,
}

type Open = unsafe extern "C" fn(*const c_char, *const c_char, c_int, *const c_char,
    *const c_char, *const SampleSpec, *const c_void, *const BufferAttr, *mut c_int) -> *mut c_void;
type Write = unsafe extern "C" fn(*mut c_void, *const c_void, usize, *mut c_int) -> c_int;
type Free = unsafe extern "C" fn(*mut c_void);

struct Pulse {
    _library: Library,
    stream: *mut c_void,
    write: Write,
    free: Free,
}

impl Pulse {
    fn open() -> Result<Self, String> {
        unsafe {
            let library = Library::new("libpulse-simple.so.0")
                .map_err(|_| "Biblioteca de áudio do Ubuntu indisponível.".to_string())?;
            let open = *library.get::<Open>(b"pa_simple_new\0").map_err(|e| e.to_string())?;
            let write = *library.get::<Write>(b"pa_simple_write\0").map_err(|e| e.to_string())?;
            let free = *library.get::<Free>(b"pa_simple_free\0").map_err(|e| e.to_string())?;
            let name = CString::new("Xadrez 3D").unwrap();
            let description = CString::new("Música e efeitos").unwrap();
            // PA_SAMPLE_S16LE e PA_STREAM_PLAYBACK.
            let spec = SampleSpec { format: 3, rate: RATE, channels: 1 };
            let attr = BufferAttr { maxlength: u32::MAX, tlength: 4096, prebuf: 0,
                minreq: u32::MAX, fragsize: u32::MAX };
            let mut error = 0;
            let stream = open(std::ptr::null(), name.as_ptr(), 1, std::ptr::null(),
                description.as_ptr(), &spec, std::ptr::null(), &attr, &mut error);
            if stream.is_null() {
                return Err("Não foi possível abrir a saída de áudio do Ubuntu. Confira o dispositivo de som.".into());
            }
            Ok(Self { _library: library, stream, write, free })
        }
    }

    fn write(&self, samples: &[i16]) -> bool {
        let mut error = 0;
        unsafe { (self.write)(self.stream, samples.as_ptr().cast(), std::mem::size_of_val(samples), &mut error) >= 0 }
    }
}

impl Drop for Pulse {
    fn drop(&mut self) { unsafe { (self.free)(self.stream) } }
}

enum Command {
    Configure { music: bool, track: String, volume: f32 },
    Play { event: String, volume: f32 },
    Stop,
}

struct Voice {
    frequency: f32,
    age: usize,
    length: usize,
    delay: usize,
    amplitude: f32,
    music: bool,
}

impl Voice {
    fn new(frequency: f32, seconds: f32, delay: f32, amplitude: f32, music: bool) -> Self {
        Self { frequency, age: 0, length: (seconds * RATE as f32) as usize,
            delay: (delay * RATE as f32) as usize, amplitude, music }
    }
}

struct Mixer {
    voices: Vec<Voice>,
    music: bool,
    track: String,
    music_volume: f32,
    next_note: usize,
    step: usize,
}

impl Mixer {
    fn new() -> Self {
        Self { voices: Vec::new(), music: false, track: "calm".into(), music_volume: 0.25, next_note: 0, step: 0 }
    }

    fn command(&mut self, command: Command) -> bool {
        match command {
            Command::Stop => return false,
            Command::Configure { music, track, volume } => {
                if !music || track != self.track {
                    self.voices.retain(|voice| !voice.music);
                    self.next_note = 0;
                    self.step = 0;
                }
                self.music = music;
                self.track = track;
                self.music_volume = volume.clamp(0.0, 1.0);
            }
            Command::Play { event, volume } => {
                let notes: &[(f32, f32, f32)] = match event.as_str() {
                    "capture" => &[(220.0, 0.0, 0.13), (330.0, 0.045, 0.15)],
                    "check" => &[(440.0, 0.0, 0.16), (659.0, 0.10, 0.20)],
                    "end" => &[(392.0, 0.0, 0.23), (523.0, 0.13, 0.23), (659.0, 0.26, 0.38)],
                    "success" => &[(523.0, 0.0, 0.13), (659.0, 0.10, 0.20)],
                    "retry" => &[(294.0, 0.0, 0.15)],
                    "select" => &[(440.0, 0.0, 0.07)],
                    _ => &[(330.0, 0.0, 0.09), (495.0, 0.025, 0.12)],
                };
                let volume = volume.clamp(0.0, 1.0);
                for &(frequency, delay, length) in notes {
                    self.voices.push(Voice::new(frequency, length, delay, 0.34 * volume, false));
                }
            }
        }
        true
    }

    fn active(&self) -> bool { self.music || !self.voices.is_empty() }

    fn render(&mut self, samples: &mut [i16]) {
        let (melody, roots, beat): (&[f32], &[f32], f32) = match self.track.as_str() {
            "night" => (&[293.66, 349.23, 440.0, 392.0, 349.23, 293.66, 261.63, 220.0], &[146.83, 123.47, 110.0, 130.81], 0.65),
            "focus" => (&[329.63, 392.0, 493.88, 392.0, 349.23, 440.0, 523.25, 440.0], &[164.81, 130.81, 146.83, 123.47], 0.36),
            _ => (&[261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 392.0], &[130.81, 110.0, 146.83, 123.47], 0.48),
        };
        for sample in samples {
            if self.music && self.next_note == 0 {
                let root = roots[(self.step / 8) % roots.len()];
                if self.step % 8 == 0 {
                    for note in [root, root * 1.5, root * 2.0] {
                        self.voices.push(Voice::new(note, beat * 7.8, 0.0, 0.045, true));
                    }
                }
                self.voices.push(Voice::new(melody[self.step % melody.len()] * root / roots[0],
                    beat * 1.8, 0.0, 0.07, true));
                self.step += 1;
                self.next_note = (beat * RATE as f32) as usize;
            }
            if self.next_note > 0 { self.next_note -= 1; }
            let mut mixed = 0.0;
            for voice in &mut self.voices {
                if voice.delay > 0 { voice.delay -= 1; continue; }
                if voice.age >= voice.length { continue; }
                let t = voice.age as f32 / voice.length as f32;
                let attack = (voice.age as f32 / (RATE as f32 * 0.012)).min(1.0);
                let envelope = attack * (1.0 - t) * (1.0 - t);
                let phase = std::f32::consts::TAU * voice.frequency * voice.age as f32 / RATE as f32;
                let gain = if voice.music { self.music_volume } else { 1.0 };
                mixed += (phase.sin() + 0.18 * (phase * 2.0).sin()) * envelope * voice.amplitude * gain;
                voice.age += 1;
            }
            *sample = (mixed.clamp(-0.95, 0.95) * i16::MAX as f32) as i16;
            self.voices.retain(|voice| voice.age < voice.length);
        }
    }
}

#[derive(Clone, Default)]
pub struct DesktopAudio {
    sender: Arc<Mutex<Option<mpsc::Sender<Command>>>>,
}

impl DesktopAudio {
    fn send(&self, command: Command) -> Result<(), String> {
        let mut slot = self.sender.lock().map_err(|_| "Áudio indisponível.".to_string())?;
        if let Some(sender) = slot.as_ref() {
            if sender.send(command).is_ok() { return Ok(()); }
        }
        *slot = None;
        Err("A saída de áudio foi interrompida. Tente novamente.".into())
    }

    fn ensure(&self) -> Result<(), String> {
        let mut slot = self.sender.lock().map_err(|_| "Áudio indisponível.".to_string())?;
        if slot.is_some() { return Ok(()); }
        let (tx, rx) = mpsc::channel();
        let (ready_tx, ready_rx) = mpsc::sync_channel(1);
        std::thread::spawn(move || {
            let pulse = match Pulse::open() {
                Ok(pulse) => {
                    if !pulse.write(&[0; BLOCK]) {
                        let _ = ready_tx.send(Err("Não foi possível enviar áudio à saída do Ubuntu.".into()));
                        return;
                    }
                    let _ = ready_tx.send(Ok(()));
                    pulse
                }
                Err(error) => { let _ = ready_tx.send(Err(error)); return; }
            };
            let mut mixer = Mixer::new();
            let mut samples = [0i16; BLOCK];
            loop {
                if !mixer.active() {
                    match rx.recv() {
                        Ok(command) => { if !mixer.command(command) { break; } }
                        Err(_) => break,
                    }
                }
                while let Ok(command) = rx.try_recv() {
                    if !mixer.command(command) { return; }
                }
                if mixer.active() {
                    mixer.render(&mut samples);
                    if !pulse.write(&samples) { return; }
                }
            }
        });
        match ready_rx.recv_timeout(Duration::from_secs(5)) {
            Ok(Ok(())) => { *slot = Some(tx); Ok(()) }
            Ok(Err(error)) => Err(error),
            Err(_) => Err("Tempo esgotado ao abrir a saída de áudio.".into()),
        }
    }

    pub fn configure(&self, music: bool, track: String, volume: f32) -> Result<(), String> {
        if !music && self.sender.lock().map_err(|_| "Áudio indisponível.".to_string())?.is_none() { return Ok(()); }
        self.ensure()?;
        self.send(Command::Configure { music, track, volume })
    }

    pub fn play(&self, event: String, volume: f32) -> Result<(), String> {
        self.ensure()?;
        self.send(Command::Play { event, volume })
    }

    pub fn stop(&self) {
        if let Ok(mut slot) = self.sender.lock() {
            if let Some(sender) = slot.take() { let _ = sender.send(Command::Stop); }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sound_produces_samples_and_finishes() {
        let mut mixer = Mixer::new();
        mixer.command(Command::Play { event: "check".into(), volume: 0.8 });
        let mut samples = [0; BLOCK];
        mixer.render(&mut samples);
        assert!(samples.iter().any(|sample| *sample != 0));
        for _ in 0..30 { mixer.render(&mut samples); }
        assert!(!mixer.active());
    }

    #[test]
    fn music_stops_and_clears_its_voices() {
        let mut mixer = Mixer::new();
        mixer.command(Command::Configure { music: true, track: "night".into(), volume: 0.5 });
        let mut samples = [0; BLOCK];
        mixer.render(&mut samples);
        assert!(samples.iter().any(|sample| *sample != 0));
        mixer.command(Command::Configure { music: false, track: "night".into(), volume: 0.5 });
        assert!(!mixer.active());
    }
}
