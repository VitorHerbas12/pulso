/* Pulso · Dashboard pessoal
   - data/live.json: indicadores reais e não sensíveis, atualizados pelo GitHub Actions
   - data/demo.json: exemplo ilustrativo (finanças sempre; o resto só se o ao vivo falhar) */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const brl = n => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(n) || 0);
const num = (n, casas = 1) => (Number(n) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });
const pct = n => `${num(n)}%`;

// Escapa texto vindo do JSON antes de montar HTML
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function bind(name, value) {
  $$(`[data-bind="${name}"]`).forEach(el => { el.textContent = value; });
}

/* ---------- Tema claro/escuro ---------- */
$('#themeToggle')?.addEventListener('click', () => {
  const root = document.documentElement;
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  try { localStorage.setItem('pulso-tema', next); } catch (e) {}
});

/* ---------- Menu: destaca a seção visível ---------- */
const navLinks = $$('.nav-link');
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    navLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`));
  });
}, { rootMargin: '-30% 0px -60% 0px' });
navLinks.map(l => $(l.getAttribute('href'))).filter(Boolean).forEach(s => observer.observe(s));

/* ---------- Converte os dois formatos para um modelo único ---------- */
function modeloDoAoVivo(live) {
  const e = live.estudos || {};
  const t = live.tarefas || {};
  return {
    aoVivo: true,
    atualizado: live.atualizado_em,
    cambio: live.cambio_usd_brl,
    metaPrincipalPct: live.meta_principal_pct,
    estudos: {
      meta: e.meta_semanal_h,
      atual: e.realizado_h,
      foco: e.foco,
      semanas: (e.historico || []).map(s => ({ rotulo: String(s.semana).split('-').pop(), horas: s.horas }))
    },
    tarefas: {
      a_fazer: t.a_fazer, em_andamento: t.em_andamento, em_revisao: t.em_revisao, concluidas: t.concluidas,
      proximas: t.proxima ? [{ titulo: t.proxima.titulo, detalhe: t.proxima.detalhe }] : []
    }
  };
}

function modeloDoExemplo(demo) {
  const e = demo.estudos;
  const meta0 = demo.metas?.[0];
  return {
    aoVivo: false,
    atualizado: demo.atualizado_em,
    cambio: demo.financas.cambio_usd_brl,
    metaPrincipalPct: meta0 ? (meta0.atual / meta0.alvo) * 100 : 0,
    estudos: { meta: e.meta_semanal_h, atual: e.semanas.at(-1)?.horas ?? 0, foco: e.foco, semanas: e.semanas },
    tarefas: {
      ...demo.tarefas,
      proximas: demo.tarefas.proximas.map(x => ({ titulo: x.titulo, detalhe: `${x.prazo} · ${x.prioridade}` }))
    }
  };
}

/* ---------- Partes do painel ---------- */
function renderStatus(m) {
  const pill = $('#pillModo');
  if (pill) {
    pill.textContent = m.aoVivo ? 'Ao vivo' : 'Dados fictícios';
    pill.className = `pill ${m.aoVivo ? 'pill-live' : 'pill-demo'}`;
  }
  $('#statusDot')?.classList.toggle('live', m.aoVivo);
  bind('statusTitulo', m.aoVivo ? 'Conectado à planilha' : 'Modo demonstração');
  bind('statusTexto', m.aoVivo ? 'Atualiza a cada 30 minutos' : 'Números fictícios');

  const d = m.atualizado ? new Date(m.atualizado.length <= 10 ? `${m.atualizado}T12:00` : m.atualizado) : null;
  bind('atualizado', d && !isNaN(d)
    ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', ...(m.aoVivo ? { hour: '2-digit', minute: '2-digit' } : { year: 'numeric' }) })
    : '—');
}

function renderKpis(m) {
  const e = m.estudos;
  const t = m.tarefas;
  const total = (t.a_fazer || 0) + (t.em_andamento || 0) + (t.em_revisao || 0) + (t.concluidas || 0);
  bind('kpiEstudo', `${num(e.atual)}h`);
  bind('kpiEstudoSub', `de ${num(e.meta)}h na meta semanal`);
  bind('kpiTarefas', `${t.concluidas ?? 0}`);
  bind('kpiTarefasSub', `de ${total} no quadro`);
  bind('kpiMeta', pct(m.metaPrincipalPct));
  bind('cambio', `R$ ${num(m.cambio, 2)}`);
}

function renderMeses(historico) {
  const el = $('#chartMeses');
  if (!el) return;
  const max = Math.max(...historico.flatMap(m => [m.receita, m.despesas]), 1);
  el.innerHTML = historico.map((m, i) => `
    <div class="bar-group" title="${esc(m.mes)}: receitas ${brl(m.receita)} · despesas ${brl(m.despesas)}">
      <div class="bar" style="height:${(m.receita / max) * 100}%; animation-delay:${i * 60}ms"></div>
      <div class="bar out" style="height:${(m.despesas / max) * 100}%; animation-delay:${i * 60 + 30}ms"></div>
      <span class="bar-label">${esc(m.mes)}</span>
    </div>`).join('');
}

function renderCategorias(categorias) {
  const el = $('#listaCategorias');
  if (!el) return;
  const total = categorias.reduce((s, c) => s + c.valor, 0) || 1;
  el.innerHTML = [...categorias]
    .sort((a, b) => b.valor - a.valor)
    .map(c => `
      <li>
        <div class="cat-row"><span>${esc(c.nome)}</span><span>${brl(c.valor)}</span></div>
        <div class="track"><span style="width:${(c.valor / total) * 100}%"></span></div>
      </li>`).join('');
}

function renderMetas(m) {
  const el = $('#listaMetas');
  if (!el) return;
  const t = m.tarefas;
  const total = (t.a_fazer || 0) + (t.em_andamento || 0) + (t.em_revisao || 0) + (t.concluidas || 0);
  const metas = [
    { titulo: 'Meta principal', p: m.metaPrincipalPct, pe: 'progresso acumulado', valor: pct(m.metaPrincipalPct) },
    { titulo: 'Estudo da semana', p: (m.estudos.atual / (m.estudos.meta || 1)) * 100, pe: 'meta semanal', valor: `${num(m.estudos.atual)}h de ${num(m.estudos.meta)}h` },
    { titulo: 'Tarefas concluídas', p: total ? (t.concluidas / total) * 100 : 0, pe: 'do quadro', valor: `${t.concluidas ?? 0} de ${total}` }
  ];
  el.innerHTML = metas.map(x => {
    const p = Math.max(0, Math.min(100, Number(x.p) || 0));
    return `
      <article class="panel goal">
        <div class="goal-top"><h3>${esc(x.titulo)}</h3><span class="goal-pct">${pct(p)}</span></div>
        <div class="track"><span style="width:${p}%"></span></div>
        <div class="goal-foot"><span><b>${esc(x.valor)}</b></span><span>${esc(x.pe)}</span></div>
      </article>`;
  }).join('');
}

function renderEstudos(e) {
  const el = $('#chartEstudos');
  const meta = Number(e.meta) || 1;
  const semanas = e.semanas.length ? e.semanas : [{ rotulo: 'Atual', horas: e.atual }];
  const max = Math.max(meta, ...semanas.map(s => s.horas)) * 1.1;

  if (el) {
    el.innerHTML = semanas.map((s, i) => `
      <div class="bar-group" title="${esc(s.rotulo)}: ${num(s.horas)}h">
        <div class="bar ${s.horas < meta ? 'below' : ''}" style="height:${(s.horas / max) * 100}%; animation-delay:${i * 50}ms"></div>
        <span class="bar-label">${esc(s.rotulo)}</span>
      </div>`).join('') +
      // linha da meta: a área do gráfico vai do topo até 26px acima da base
      `<div class="goal-line" style="bottom:calc(26px + (100% - 26px) * ${meta / max})"></div>`;
  }

  const p = Math.min(100, (e.atual / meta) * 100);
  $('#ringEstudo')?.style.setProperty('--p', p.toFixed(1));
  bind('pctEstudo', pct(p));
  bind('horasSemana', `${num(e.atual)}h de ${num(meta)}h`);
  bind('metaEstudo', `${num(meta)}h por semana`);
  bind('foco', e.foco || '—');
}

function renderTarefas(t) {
  bind('aFazer', t.a_fazer ?? 0);
  bind('andamento', t.em_andamento ?? 0);
  bind('revisao', t.em_revisao ?? 0);
  bind('concluidas', t.concluidas ?? 0);

  const el = $('#listaTarefas');
  if (!el) return;
  el.innerHTML = t.proximas.length
    ? t.proximas.map(x => `
      <li>
        <span>${esc(x.titulo)}</span>
        <span class="task-meta"><span class="task-date">${esc(x.detalhe)}</span></span>
      </li>`).join('')
    : '<li><span>Nenhuma tarefa cadastrada.</span></li>';
}

function renderAcoes(m) {
  const el = $('#listaAcoes');
  if (!el) return;
  const e = m.estudos;
  const t = m.tarefas;
  const falta = Math.max(0, (e.meta || 0) - (e.atual || 0));
  const acoes = [
    { rotulo: 'Próximo passo', titulo: t.proximas[0]?.titulo || 'Nenhuma tarefa cadastrada', detalhe: t.proximas[0]?.detalhe || 'Cadastre a próxima entrega na planilha.' },
    falta > 0
      ? { rotulo: 'Estudos', titulo: `Faltam ${num(falta)}h para a meta da semana`, detalhe: `Foco do momento: ${e.foco || '—'}.` }
      : { rotulo: 'Conquista', titulo: 'Meta de estudo da semana batida', detalhe: `${num(e.atual)}h registradas em ${e.foco || 'estudos'}.` },
    { rotulo: 'Tarefas', titulo: `${t.em_andamento ?? 0} em andamento, ${t.a_fazer ?? 0} a fazer`, detalhe: `${t.em_revisao ?? 0} aguardando revisão.` }
  ];
  el.innerHTML = acoes.map(a => `
    <article class="panel action">
      <small>${esc(a.rotulo)}</small>
      <h3>${esc(a.titulo)}</h3>
      <p>${esc(a.detalhe)}</p>
    </article>`).join('');
}

/* ---------- Carregamento ---------- */
async function lerJson(url) {
  const resp = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return resp.json();
}

async function carregar() {
  let demo;
  try {
    demo = await lerJson('data/demo.json');
  } catch (erro) {
    console.error('Pulso: não foi possível carregar o exemplo.', erro);
  }

  let modelo = null;
  try {
    modelo = modeloDoAoVivo(await lerJson('data/live.json'));
  } catch (erro) {
    console.warn('Pulso: dados ao vivo indisponíveis, usando o exemplo.', erro);
    if (demo) modelo = modeloDoExemplo(demo);
  }

  if (demo) {
    renderMeses(demo.financas.historico);
    renderCategorias(demo.financas.categorias);
  }

  if (!modelo) {
    document.documentElement.dataset.status = 'erro';
    return;
  }

  renderStatus(modelo);
  renderKpis(modelo);
  renderMetas(modelo);
  renderEstudos(modelo.estudos);
  renderTarefas(modelo.tarefas);
  renderAcoes(modelo);
  document.documentElement.dataset.status = modelo.aoVivo ? 'ao-vivo' : 'exemplo';
}

carregar();
