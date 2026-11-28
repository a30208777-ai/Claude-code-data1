"""Ponte para o canais_fala.py: o mesmo Supabase do bot (variáveis do Render)
e a IA com as mesmas IAs do IA/modelos.py (troca de modelo sozinha).

Chaves das IAs: CHAVE_GROQ, CHAVE_GEMINI, CHAVE_MISTRAL, CHAVE_COHERE, ... (variáveis do Render).
Provedores sem chave (Kilo, LLM7, OVH) funcionam mesmo sem nenhuma chave.
"""
import os

from modelos import Roteador

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
_CHAVE = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_HEADERS = {"apikey": _CHAVE, "Authorization": f"Bearer {_CHAVE}", "Content-Type": "application/json"}

INSTRUCAO = ("Você é o VISTA BOT, o bot do servidor do Discord do VISTA (uma plataforma brasileira e grátis de jogos "
             "feitos pela comunidade, com Studio para criar jogos 3D em Lua ou Python). Responda em português do "
             "Brasil, curto (até 6 linhas), simpático e sem inventar recursos. Site: https://rolox-gj2i.onrender.com")

roteador = Roteador(prazo=25.0, timeout_por_modelo=12.0)


def perguntar(pergunta: str, historico: list | None = None) -> tuple[str | None, str | None]:
    """Devolve (modelo, resposta) ou (None, None) se nenhuma IA respondeu."""
    msgs = [{"role": "system", "content": INSTRUCAO}] + (historico or [])[-6:] + [{"role": "user", "content": pergunta[:1500]}]
    return roteador.perguntar(msgs)
