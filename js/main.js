/* aRisk · scripts do site */
{
  const raiz = document.documentElement;
  const CHAVE = 'arisk-a11y';
  const ESCALAS = [0.9, 1, 1.12, 1.25, 1.4];
  const FLAGS = ['contraste', 'sublinhar', 'legivel', 'espacamento', 'semMovimento', 'narracao'];
  const WHATS = '5534998731611';
  const EMAIL = 'contato@arisk.tec.br';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Avisos rápidos (toasts) ---------- */
  const ICONES = { dica: 'i-dica', sucesso: 'i-sucesso', importante: 'i-importante', cuidado: 'i-cuidado', erro: 'i-erro' };
  const ROTULOS = { dica: 'Dica', sucesso: 'Pronto', importante: 'Importante', cuidado: 'Cuidado', erro: 'Erro' };
  function aviso(tipo, texto, tempo = 6000) {
    const caixa = $('#toasts');
    if (!caixa) return;
    const el = document.createElement('div');
    el.className = `aviso aviso--${tipo}`;
    el.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
    el.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#${ICONES[tipo]}"/></svg><p><strong></strong> <span></span></p>`;
    el.querySelector('strong').textContent = ROTULOS[tipo] + ':';
    el.querySelector('span').textContent = texto;
    caixa.appendChild(el);
    if (tempo) setTimeout(() => el.remove(), tempo);
  }
  window.ariskAviso = aviso;

  /* ---------- Respostas de erro globais ---------- */
  let erroMostrado = false;
  window.addEventListener('error', (e) => {
    // Falha ao carregar imagem/logo: troca pelo nome em texto
    const alvo = e.target;
    if (alvo && alvo.tagName === 'IMG') {
      const span = document.createElement('span');
      span.className = alvo.className;
      span.textContent = alvo.alt || 'aRisk';
      span.style.cssText = 'font:800 1.6rem Outfit,sans-serif;color:#6D28D9';
      alvo.replaceWith(span);
      return;
    }
    // Scripts/estilos externos que não carregaram (ex.: VLibras bloqueado) não interrompem o uso do site
    if (!(e instanceof ErrorEvent)) return;
    if (erroMostrado) return;
    erroMostrado = true;
    aviso('erro', 'Algo nesta página não carregou como deveria. Recarregue a página ou fale conosco pelo WhatsApp (34) 99873-1611.', 10000);
  }, true);
  window.addEventListener('unhandledrejection', () => {
    if (erroMostrado) return;
    erroMostrado = true;
    aviso('erro', 'Não foi possível concluir uma ação. Tente novamente em instantes.', 8000);
  });

  const faixaOffline = $('#offline');
  const atualizaConexao = () => { if (faixaOffline) faixaOffline.hidden = navigator.onLine; };
  window.addEventListener('offline', () => { atualizaConexao(); });
  window.addEventListener('online', () => { atualizaConexao(); aviso('sucesso', 'Conexão restabelecida.', 4000); });
  atualizaConexao();

  /* ---------- Preferências (tema + acessibilidade) ---------- */
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) { prefs = {}; }
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(prefs)); } catch (e) { /* navegador sem armazenamento */ } };
  const mqEscuro = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;

  function aplicar() {
    const tema = prefs.tema === 'dia' || prefs.tema === 'noite' ? prefs.tema : (mqEscuro && mqEscuro.matches ? 'noite' : 'dia');
    raiz.dataset.tema = tema;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = tema === 'noite' ? '#1B1033' : '#6D28D9';
    const f = prefs.fonte == null ? 1 : prefs.fonte;
    raiz.style.setProperty('--escala', ESCALAS[f]);
    FLAGS.forEach((k) => raiz.classList.toggle('a11y-' + k, !!prefs[k]));
    // Sincroniza controles
    $$('input[name="tema"]').forEach((r) => { r.checked = r.value === (prefs.tema || 'auto'); });
    const out = $('#a11y-fonte');
    if (out) out.textContent = Math.round(ESCALAS[f] * 100) + '%';
    $$('[data-pref]').forEach((c) => { c.checked = !!prefs[c.dataset.pref]; });
  }
  if (mqEscuro) mqEscuro.addEventListener('change', () => { if (!prefs.tema || prefs.tema === 'auto') aplicar(); });

  const painel = $('#a11y');
  const abrir = $('#a11y-abrir');
  function mostrarPainel(sim) {
    painel.hidden = !sim;
    abrir.setAttribute('aria-expanded', String(sim));
    abrir.setAttribute('aria-label', sim ? 'Fechar opções de acessibilidade' : 'Abrir opções de acessibilidade');
    if (sim) { const f = $('input[name="tema"]:checked', painel) || $('input,button', painel); f && f.focus(); }
  }
  abrir.addEventListener('click', () => mostrarPainel(painel.hidden));
  $('#a11y-fechar').addEventListener('click', () => { mostrarPainel(false); abrir.focus(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !painel.hidden) { mostrarPainel(false); abrir.focus(); }
    // Atalho: Alt + A abre o painel de acessibilidade
    if (e.altKey && (e.key === 'a' || e.key === 'A')) { e.preventDefault(); mostrarPainel(painel.hidden); }
  });
  document.addEventListener('click', (e) => {
    if (!painel.hidden && !painel.contains(e.target) && !abrir.contains(e.target)) mostrarPainel(false);
  });


  /* ---------- Narração (lê o trecho sob o cursor ou com foco) ---------- */
  const voz = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null;
  const LEGIVEIS = 'h1,h2,h3,p,li,a,button,label,summary,td,th,dt,dd,figcaption,legend,input,select,textarea,img,[role="img"]';
  let lendo = null, espera = null;
  const vozPt = () => (voz ? voz.getVoices().find((v) => /^pt[-_]BR/i.test(v.lang)) || voz.getVoices().find((v) => /^pt/i.test(v.lang)) : null);
  function textoDe(el) {
    if (el.matches('input,select,textarea')) {
      const rotulo = el.labels && el.labels[0] ? el.labels[0].innerText : (el.getAttribute('aria-label') || '');
      const valor = el.type === 'checkbox' ? (el.checked ? 'marcado' : 'não marcado') : (el.tagName === 'SELECT' ? el.options[el.selectedIndex].text : el.value);
      return `${rotulo}. Campo ${valor ? ': ' + valor : 'vazio'}`;
    }
    return (el.getAttribute('aria-label') || el.getAttribute('alt') || el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function marcar(el) { if (lendo) lendo.classList.remove('lendo'); lendo = el; if (el) el.classList.add('lendo'); }
  function falarTexto(txt, el) {
    if (!voz || !txt) return;
    voz.cancel();
    const f = new SpeechSynthesisUtterance(txt.slice(0, 800));
    f.lang = 'pt-BR'; const v = vozPt(); if (v) f.voice = v;
    f.onend = f.onerror = () => { if (lendo === el) marcar(null); };
    marcar(el || null);
    voz.speak(f);
  }
  function pararNarracao() { clearTimeout(espera); if (voz) voz.cancel(); marcar(null); }
  function narrar(e, atraso) {
    if (!prefs.narracao || !voz) return;
    const el = e.target.closest && e.target.closest(LEGIVEIS);
    if (!el || el === lendo || el.closest('svg[aria-hidden="true"]')) return;
    clearTimeout(espera);
    espera = setTimeout(() => falarTexto(textoDe(el), el), atraso);
  }
  document.addEventListener('mouseover', (e) => narrar(e, 350));
  document.addEventListener('focusin', (e) => narrar(e, 0));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lendo) pararNarracao(); });
  if (voz) voz.addEventListener && voz.addEventListener('voiceschanged', () => {});
  if (prefs.narracao && !voz) { prefs.narracao = false; salvar(); }

  $$('input[name="tema"]').forEach((r) => r.addEventListener('change', () => {
    prefs.tema = r.value; salvar(); aplicar();
    aviso('dica', r.value === 'auto' ? 'Tema automático: segue a configuração do seu aparelho.' : `Tema ${r.value} ativado.`, 3000);
  }));
  $$('[data-fonte]').forEach((b) => b.addEventListener('click', () => {
    const atual = prefs.fonte == null ? 1 : prefs.fonte;
    const novo = Math.min(ESCALAS.length - 1, Math.max(0, atual + Number(b.dataset.fonte)));
    if (novo === atual) { aviso('cuidado', novo === 0 ? 'Este já é o menor tamanho de texto.' : 'Este já é o maior tamanho de texto.', 3000); return; }
    prefs.fonte = novo; salvar(); aplicar();
  }));
  $$('[data-pref]').forEach((c) => c.addEventListener('change', () => {
    if (c.dataset.pref === 'narracao') {
      if (c.checked && !voz) { c.checked = false; aviso('cuidado', 'Este navegador não oferece leitura em voz alta. Tente pelo Chrome, Edge ou Safari atualizados.', 6000); return; }
      if (c.checked) falarTexto('Narração ativada. Passe o cursor ou navegue com a tecla Tab sobre um texto para ouvir. Pressione Esc para parar.');
      else pararNarracao();
    }
    prefs[c.dataset.pref] = c.checked; salvar(); aplicar();
  }));
  $('#a11y-reset').addEventListener('click', () => { pararNarracao(); prefs = {}; salvar(); aplicar(); aviso('sucesso', 'Preferências de acessibilidade restauradas.', 3000); });
  aplicar();

  /* ---------- Menu mobile ---------- */
  const btnMenu = $('.btn-menu');
  const menu = $('#menu');
  const fecharMenu = () => { menu.classList.remove('aberto'); btnMenu.setAttribute('aria-expanded', 'false'); btnMenu.setAttribute('aria-label', 'Abrir menu'); btnMenu.querySelector('use').setAttribute('href', '#i-menu'); };
  btnMenu.addEventListener('click', () => {
    const abre = !menu.classList.contains('aberto');
    menu.classList.toggle('aberto', abre);
    btnMenu.setAttribute('aria-expanded', String(abre));
    btnMenu.setAttribute('aria-label', abre ? 'Fechar menu' : 'Abrir menu');
    btnMenu.querySelector('use').setAttribute('href', abre ? '#i-fechar' : '#i-menu');
  });
  $$('a', menu).forEach((a) => a.addEventListener('click', fecharMenu));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('aberto')) { fecharMenu(); btnMenu.focus(); } });

  /* ---------- Formulário de contato (validação + respostas de erro) ---------- */
  const form = $('#form-contato');
  const resumo = $('#form-resumo');
  const ok = $('#form-ok');
  const REGRAS = [
    { id: 'f-nome', nome: 'Seu nome', testa: (v) => v.trim().length >= 2 || (v.trim() ? 'Digite o nome completo (mínimo 2 letras).' : 'Informe seu nome.') },
    { id: 'f-email', nome: 'E-mail', testa: (v) => (!v.trim() ? 'Informe seu e-mail.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'E-mail inválido. Exemplo: nome@empresa.com.br') },
    { id: 'f-volume', nome: 'Chargebacks por mês', testa: (v) => !!v || 'Selecione uma faixa de volume.' },
    { id: 'f-msg', nome: 'Mensagem', testa: (v) => v.trim().length >= 10 || 'Escreva uma mensagem com pelo menos 10 caracteres.' },
    { id: 'f-lgpd', nome: 'Autorização LGPD', testa: (_, el) => el.checked || 'Marque a autorização para podermos responder.' },
  ];
  function validaCampo(r) {
    const el = $('#' + r.id);
    const res = r.testa(el.value, el);
    const msg = res === true ? '' : res;
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    el.classList.add('tocado');
    $('#' + r.id + '-erro').textContent = msg;
    return msg;
  }
  REGRAS.forEach((r) => {
    const el = $('#' + r.id);
    el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'blur', () => validaCampo(r));
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') validaCampo(r); });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    ok.hidden = true;
    const canal = (e.submitter && e.submitter.value) || 'whatsapp';
    const erros = REGRAS.map((r) => ({ r, msg: validaCampo(r) })).filter((x) => x.msg);
    if (erros.length) {
      resumo.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-erro"/></svg><div><p><strong>Erro:</strong> revise ' + (erros.length === 1 ? 'o campo abaixo' : `os ${erros.length} campos abaixo`) + ' antes de enviar.</p><ul></ul></div>';
      const ul = resumo.querySelector('ul');
      erros.forEach(({ r, msg }) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = '#' + r.id; a.textContent = `${r.nome}: ${msg}`;
        a.addEventListener('click', (ev) => { ev.preventDefault(); $('#' + r.id).focus(); });
        li.appendChild(a); ul.appendChild(li);
      });
      resumo.hidden = false; resumo.focus();
      return;
    }
    resumo.hidden = true;
    const d = Object.fromEntries(new FormData(form));
    const texto = `${d.mensagem.trim()}\n\nNome: ${d.nome.trim()}\nE-mail: ${d.email.trim()}` + (d.loja.trim() ? `\nLoja/site: ${d.loja.trim()}` : '') + `\nChargebacks por mês: ${d.volume}`;
    const url = canal === 'email'
      ? `mailto:${EMAIL}?subject=${encodeURIComponent('Contato pelo site · ' + d.nome.trim())}&body=${encodeURIComponent(texto)}`
      : `https://wa.me/${WHATS}?text=${encodeURIComponent(texto)}`;
    const link = document.createElement('a');
    link.href = url; link.target = '_blank'; link.rel = 'noopener';
    link.textContent = canal === 'email' ? 'abrir o e-mail novamente' : 'abrir o WhatsApp novamente';
    ok.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-sucesso"/></svg><p></p>';
    const p = ok.querySelector('p');
    p.append(Object.assign(document.createElement('strong'), { textContent: 'Mensagem pronta! ' }),
      canal === 'email' ? 'Abrimos o seu aplicativo de e-mail com o texto preenchido. Confira e clique em enviar. Se nada abriu, ' : 'Abrimos o WhatsApp com o texto preenchido. Confira e toque em enviar. Se nada abriu, ',
      link, canal === 'email' ? ` ou escreva para ${EMAIL}.` : ' ou chame no (34) 99873-1611.');
    ok.hidden = false;
    try { link.cloneNode(true).click(); } catch (err) { aviso('cuidado', 'Não conseguimos abrir o aplicativo automaticamente. Use o link na mensagem verde.'); }
    ok.focus();
  });

  /* ---------- Ano do rodapé ---------- */
  const ano = $('#ano');
  if (ano) ano.textContent = new Date().getFullYear();
}
