/* Pulso · Dashboard pessoal
   Lê data/demo.json (dados fictícios) e monta o painel. */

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

/* ---------- Partes do painel ---------- */
function renderKpis(f) {
  bind('saldo', brl(f.saldo_brl));
  bind('receita', brl(f.receita_mes_brl));
  bind('despesas', brl(f.despesas_mes_brl));
  bind('cambio', `R$ ${num(f.cambio_usd_brl, 2)}`);

  $$('[data-delta]').forEach(el => {
    const v = Number(f.variacao?.[el.dataset.delta] ?? 0);
    const melhorou = el.dataset.inverso ? v < 0 : v > 0;
    const seta = v > 0 ? '▲' : v < 0 ? '▼' : '•';
    el.textContent = `${seta} ${pct(Math.abs(v))} vs mês anterior`;
    if (!el.dataset.neutro && v !== 0) el.classList.add(melhorou ? 'up' : 'down');
  });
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

function renderMetas(metas) {
  const el = $('#listaMetas');
  if (!el) return;
  const fmt = (v, u) => (u === 'brl' ? brl(v) : `${num(v)} ${esc(u)}`);
  el.innerHTML = metas.map(m => {
    const p = Math.min(100, (m.atual / m.alvo) * 100);
    return `
      <article class="panel goal">
        <div class="goal-top"><h3>${esc(m.titulo)}</h3><span class="goal-pct">${pct(p)}</span></div>
        <div class="track"><span style="width:${p}%"></span></div>
        <div class="goal-foot"><span><b>${fmt(m.atual, m.unidade)}</b> de ${fmt(m.alvo, m.unidade)}</span><span>${esc(m.prazo)}</span></div>
      </article>`;
  }).join('');
}

function renderEstudos(e) {
  const el = $('#chartEstudos');
  const meta = Number(e.meta_semanal_h) || 1;
  const max = Math.max(meta, ...e.semanas.map(s => s.horas)) * 1.1;

  if (el) {
    el.innerHTML = e.semanas.map((s, i) => `
      <div class="bar-group" title="${esc(s.rotulo)}: ${num(s.horas)}h">
        <div class="bar ${s.horas < meta ? 'below' : ''}" style="height:${(s.horas / max) * 100}%; animation-delay:${i * 50}ms"></div>
        <span class="bar-label">${esc(s.rotulo)}</span>
      </div>`).join('') +
      // linha da meta: a área do gráfico vai do topo até 26px acima da base
      `<div class="goal-line" style="bottom:calc(26px + (100% - 26px) * ${meta / max})"></div>`;
  }

  const atual = e.semanas.at(-1)?.horas ?? 0;
  const p = Math.min(100, (atual / meta) * 100);
  $('#ringEstudo')?.style.setProperty('--p', p.toFixed(1));
  bind('pctEstudo', pct(p));
  bind('horasSemana', `${num(atual)}h de ${num(meta)}h`);
  bind('metaEstudo', `${num(meta)}h por semana`);
  bind('foco', e.foco);
}

function renderTarefas(t) {
  bind('aFazer', t.a_fazer);
  bind('andamento', t.em_andamento);
  bind('revisao', t.em_revisao);
  bind('concluidas', t.concluidas);

  const el = $('#listaTarefas');
  if (!el) return;
  const classe = p => ({ Alta: 'prio-alta', 'Média': 'prio-media' }[p] || 'prio-baixa');
  el.innerHTML = t.proximas.map(x => `
    <li>
      <span>${esc(x.titulo)}</span>
      <span class="task-meta"><span class="task-date">${esc(x.prazo)}</span><span class="prio ${classe(x.prioridade)}">${esc(x.prioridade)}</span></span>
    </li>`).join('');
}

function renderAcoes(acoes) {
  const el = $('#listaAcoes');
  if (!el) return;
  el.innerHTML = acoes.map(a => `
    <article class="panel action">
      <small>${esc(a.rotulo)}</small>
      <h3>${esc(a.titulo)}</h3>
      <p>${esc(a.detalhe)}</p>
    </article>`).join('');
}

/* ---------- Carregamento ---------- */
async function carregar() {
  try {
    const resp = await fetch('data/demo.json', { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const d = await resp.json();

    const [ano, mes, dia] = String(d.atualizado_em || '').split('-');
    bind('atualizado', dia ? `${dia}/${mes}/${ano}` : '—');

    renderKpis(d.financas);
    renderMeses(d.financas.historico);
    renderCategorias(d.financas.categorias);
    renderMetas(d.metas);
    renderEstudos(d.estudos);
    renderTarefas(d.tarefas);
    renderAcoes(d.acoes);
    document.documentElement.dataset.status = 'ok';
  } catch (erro) {
    console.error('Pulso: não foi possível carregar os dados.', erro);
    document.documentElement.dataset.status = 'erro';
  }
}

carregar();
