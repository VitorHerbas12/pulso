# Arquitetura do Pulso

## Fonte de dados
A planilha privada do Google Sheets guarda os lançamentos e faz os cálculos.

## Sincronização
`scripts/sync_dashboard.py` lê apenas as células de resumo da planilha. O workflow do GitHub Actions roda o script sob demanda, autenticando com Workload Identity Federation (sem chave salva).

## Interface
Página estática (HTML, CSS e JavaScript), publicada na Vercel. A versão pública usa `data/demo.json`, com dados fictícios.

## Princípios
- não publicar dados pessoais reais;
- não inventar indicadores fora do que a planilha calcula;
- manter o painel leve, sem frameworks.
