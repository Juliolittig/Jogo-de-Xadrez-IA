const $ = (selector) => document.querySelector(selector);

export class ExperienceSettings {
  constructor(audio, scene, { beforeOpen, afterClose }) {
    this.audio = audio;
    this.scene = scene;
    this.beforeOpen = beforeOpen;
    this.afterClose = afterClose;
    const fields = ['sounds', 'music', 'volume', 'musicVolume', 'track', 'effects'];
    this.fields = fields;
    document.querySelectorAll('[data-open-experience]').forEach((button) => {
      button.addEventListener('click', () => {
        this.beforeOpen();
        this.fill();
        $('#experience-dialog').showModal();
      });
    });
    $('#experience-close').addEventListener('click', () => $('#experience-dialog').close());
    $('#experience-dialog').addEventListener('close', () => this.afterClose());
    fields.forEach((name) => {
      const input = $('#experience-' + name);
      input.addEventListener('input', () => {
        this.audio.configure({ [name]: input.type === 'checkbox' ? input.checked : name === 'track' ? input.value : Number(input.value) / 100 });
        if (name === 'effects') this.scene?.setEffectsEnabled(input.checked);
        this.volumes();
      });
    });
    $('#experience-test').addEventListener('click', async () => {
      $('#audio-status').textContent = 'Testando saída de áudio…';
      const played = await this.audio.play('check', true);
      if (played && !this.audio.nativeInvoke) $('#audio-status').textContent = 'Som de teste enviado.';
    });
    document.addEventListener('xadrez-audio-status', (event) => {
      $('#audio-status').textContent = event.detail;
    });
    $('#effect-test').addEventListener('click', () => {
      const preview = $('#effect-preview');
      preview.classList.remove('show-effect');
      void preview.offsetWidth;
      preview.classList.add('show-effect');
      this.scene?.previewEffect();
    });
    this.scene?.setEffectsEnabled(this.audio.settings.effects);
  }

  fill() {
    $('#audio-status').textContent = this.audio.status;
    this.fields.forEach((name) => {
      const input = $('#experience-' + name);
      if (input.type === 'checkbox') input.checked = Boolean(this.audio.settings[name]);
      else if (name === 'track') input.value = this.audio.settings[name];
      else input.value = String(Math.round(this.audio.settings[name] * 100));
    });
    this.volumes();
  }

  volumes() {
    $('#experience-volume-label').textContent = Math.round(this.audio.settings.volume * 100) + '%';
    $('#experience-musicVolume-label').textContent = Math.round(this.audio.settings.musicVolume * 100) + '%';
  }
}
