# Pulso · Dashboard pessoal

Painel pessoal de **finanças, metas, estudos e tarefas**, feito com HTML, CSS e JavaScript puros, com tema claro e escuro.

**Ver online:** https://vm-intelligence.vercel.app

> A versão pública usa **dados de demonstração** (`data/demo.json`). Os dados reais ficam apenas numa planilha privada do Google Sheets e não são publicados.

## O que o painel mostra

- **Visão geral:** saldo, receitas, despesas e câmbio, com variação em relação ao mês anterior
- **Finanças:** gráfico de receitas x despesas dos últimos 6 meses e gastos por categoria
- **Metas:** objetivos com barra de progresso e prazo
- **Estudos:** horas por semana comparadas com a meta semanal
- **Tarefas:** andamento e próximas entregas
- **Central de ação:** recomendações a partir dos números

## Como funciona

```text
Google Sheets privado (lançamentos e cálculos)
        ↓
scripts/sync_dashboard.py (lê só as células de resumo)
        ↓
GitHub Actions + Workload Identity Federation (sem chave JSON)
        ↓
Painel web publicado na Vercel
```

## Tecnologias

HTML · CSS · JavaScript · Python · GitHub Actions · Google Sheets API · Vercel

## Estrutura

```text
index.html               página do painel
assets/css/styles.css    visual (temas claro e escuro)
assets/js/app.js         monta gráficos e cartões a partir do JSON
data/demo.json           dados fictícios da demonstração
scripts/                 sincronização com a planilha (Python)
.github/workflows/       execução manual da sincronização
```

## Segurança

- O ID da planilha fica numa variável do repositório, não no código.
- A autenticação com o Google usa Workload Identity Federation, sem chave salva.
- O script lê apenas células agregadas; nenhuma linha individual é exportada.
- Nada da planilha real é gravado neste repositório.

---

Projeto de [Vitor Herbas](https://vm-portfolio-dusky.vercel.app).
