(async () => {
  const $ = (selector) => document.querySelector(selector);
  const wait = async (predicate, label) => {
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (predicate()) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('Tempo esgotado: ' + label);
  };
  const report = [];
  try {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (document.documentElement.dataset.appReady !== 'true') {
      const script = document.querySelector('script[type=module]');
      try { await import(script.src); } catch (error) { throw new Error('Inicialização: ' + error.message + ' · ' + script.src); }
      throw new Error('Inicialização incompleta · ' + location.href);
    }
    await wait(() => $('#open-training') && $('#preview-fallback').hidden, 'menu 3D');
    report.push('menu');
    $('[data-open-experience]').click();
    $('#experience-test').click();
    await wait(() => $('#audio-status').textContent.includes('nativa disponível'), 'saída de áudio');
    report.push('áudio nativo');
    $('#effect-test').click();
    await wait(() => $('#effect-preview').classList.contains('show-effect'), 'efeito visual');
    report.push('efeito visual');
    $('#experience-music').checked = true;
    $('#experience-music').dispatchEvent(new Event('input'));
    $('#experience-music').checked = false;
    $('#experience-music').dispatchEvent(new Event('input'));
    $('#experience-close').click();
    $('#open-training').click();
    await wait(() => $('#training-dialog').open, 'treinamento');
    $('#training-input').value = 'f7g7';
    $('#training-form').requestSubmit();
    await wait(() => $('#training-status').textContent.includes('concluído'), 'solução');
    report.push('treinamento');
    $('#training-category').value = 'calculo';
    $('#training-category').dispatchEvent(new Event('change'));
    $('#training-picker').value = '8';
    $('#training-picker').dispatchEvent(new Event('change'));
    $('#training-input').value = 'f6f7';
    $('#training-form').requestSubmit();
    await wait(() => $('#training-status').textContent.includes('Boa chave'), 'cálculo');
    report.push('resposta adversária');
    $('#training-category').value = 'estrategia';
    $('#training-category').dispatchEvent(new Event('change'));
    $('#training-hint').click();
    await wait(() => $('#training-status').textContent.includes('Dica:'), 'dica posicional');
    report.push('treino posicional Stockfish');
    $('#training-close').click();
    $('[data-new-mode="computer"]').click();
    $('#setup-color').value = 'b';
    $('#setup-form').requestSubmit();
    await wait(() => $('#move-list tr'), 'lance Stockfish');
    report.push('Stockfish');
    $('#analyze').click();
    await wait(() => !$('#evaluation-section').hidden && $('#evaluation-chart svg'), 'gráfico');
    report.push('análise e gráfico');
    $('#analysis-dialog [data-close]').click();
    $('#back-menu').click();
    await wait(() => !$('#continue-match').hidden, 'partida salva');
    report.push('retomada');
    await window.__TAURI__.core.invoke('desktop_smoke_report', { report: report.join(', '), success: true });
  } catch (error) {
    await window.__TAURI__.core.invoke('desktop_smoke_report', { report: report.join(', ') + ' | ' + error.message, success: false });
  }
})();
