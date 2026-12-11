"""Sincroniza o Pulso com a planilha privada do Google Sheets.

Publica em data/live.json SOMENTE indicadores não sensíveis:
câmbio, estudos, tarefas e progresso (%) da meta principal.

Nunca publica: saldo, receitas, despesas, dívidas, valores ou nomes de metas,
dados de freelance, nem qualquer linha individual da planilha.
"""

import json
import os
from datetime import datetime, timezone
from pathlib import Path

import google.auth
import gspread

# O ID da planilha vem só da variável de ambiente (nunca fica no código).
SPREADSHEET_ID = os.environ["SPREADSHEET_ID"]

SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets.readonly",
    "https://www.googleapis.com/auth/drive.readonly",
]

OUTPUT = Path(os.getenv("OUTPUT_PATH", "data/live.json"))

# Quantas semanas de histórico de estudo o painel mostra
SEMANAS_HISTORICO = 8


def number(value, default=0.0):
    if value is None:
        return default

    if isinstance(value, (int, float)):
        return float(value)

    text = str(value).strip()

    if not text:
        return default

    text = (
        text.replace("R$", "")
        .replace("US$", "")
        .replace("%", "")
        .replace("h", "")
        .replace("/mês", "")
        .replace("/semana", "")
        .strip()
    )

    # Formato pt-BR: 2.857,14 -> 2857.14
    if "," in text:
        text = text.replace(".", "").replace(",", ".")

    try:
        return float(text)
    except ValueError:
        return default


def percent(value):
    if isinstance(value, (int, float)):
        # Google Sheets pode retornar percentual como 0.25 ou 25 dependendo do modo.
        return float(value * 100 if 0 <= value <= 1 else value)

    return number(value)


def text(value, fallback="—"):
    value = "" if value is None else str(value).strip()
    return value or fallback


def first(block, fallback=""):
    if not block or not block[0]:
        return fallback
    return block[0][0]


def read_previous():
    try:
        return json.loads(OUTPUT.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def main():
    creds, _ = google.auth.default(scopes=SCOPES)
    client = gspread.authorize(creds)
    workbook = client.open_by_key(SPREADSHEET_ID)

    dashboard = workbook.worksheet("DASHBOARD")
    config = workbook.worksheet("CONFIG")

    # Apenas células de resumo. Nenhuma linha transacional é lida.
    (
        cambio,
        meta_progresso,
        a_fazer, andamento, revisao, concluidas,
        estudo_realizado, estudo_progresso,
        prox_tarefa, prox_tarefa_detalhe,
        foco,
    ) = dashboard.batch_get([
        "H7",
        "K13",
        "D30", "D31", "D32", "D33",
        "H31", "H32",
        "B39", "B40",
        "H39",
    ])
    (meta_semanal,) = config.batch_get(["B13"])

    realizado_h = number(first(estudo_realizado))

    # Histórico semanal de estudo: guarda a semana atual no próprio arquivo público
    previous = read_previous()
    now = datetime.now(timezone.utc)
    iso = now.isocalendar()
    semana_atual = f"{iso[0]}-S{iso[1]:02d}"
    historico = [s for s in previous.get("estudos", {}).get("historico", []) if s.get("semana") != semana_atual]
    historico.append({"semana": semana_atual, "horas": realizado_h})
    historico = sorted(historico, key=lambda s: s["semana"])[-SEMANAS_HISTORICO:]

    data = {
        "cambio_usd_brl": number(first(cambio)),
        "meta_principal_pct": round(percent(first(meta_progresso)), 1),
        "estudos": {
            "meta_semanal_h": number(first(meta_semanal), 10.0),
            "realizado_h": realizado_h,
            "progresso_pct": round(percent(first(estudo_progresso)), 1),
            "foco": text(first(foco), "Python"),
            "historico": historico,
        },
        "tarefas": {
            "a_fazer": int(number(first(a_fazer))),
            "em_andamento": int(number(first(andamento))),
            "em_revisao": int(number(first(revisao))),
            "concluidas": int(number(first(concluidas))),
            "proxima": {
                "titulo": text(first(prox_tarefa), "Nenhuma tarefa cadastrada"),
                "detalhe": text(first(prox_tarefa_detalhe), ""),
            },
        },
    }

    # Só grava (e gera commit) quando algum indicador mudou de verdade
    anterior = {k: v for k, v in previous.items() if k != "atualizado_em"}
    if anterior == data:
        print("Nenhuma alteração nos indicadores.")
        return

    data = {"atualizado_em": now.isoformat(timespec="minutes"), **data}
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Indicadores atualizados: {OUTPUT}")


if __name__ == "__main__":
    main()
