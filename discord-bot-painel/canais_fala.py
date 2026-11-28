# ================= CANAL DE FALA DO BOT (/mensagens) =================
# O administrador escolhe em qual canal o bot pode falar. Nos outros, o bot fica em silêncio.
# Canais com nome de armadilha (honeypot) nunca são aceitos: esses canais servem para
# pegar bots de spam, e o bot não deve cair nessa armadilha.

import re

import discord
import requests

import chat_ias as core

PALAVRAS_ARMADILHA = (
    "armadilha", "honeypot", "honey-pot", "honey", "trap", "isca",
    "pote-de-mel", "pote de mel", "anti-spam", "antispam", "bot-trap", "spam-bot",
)

_cache = {}  # guild_id -> canal_id (ou None)


def canal_suspeito(nome: str) -> bool:
    limpo = re.sub(r"[^a-z0-9\- ]", "", nome.lower())
    return any(p in limpo for p in PALAVRAS_ARMADILHA)


def _sb_get(guild_id: int):
    r = requests.get(
        f"{core.SUPABASE_URL}/rest/v1/canais_fala",
        headers={**core.SUPABASE_HEADERS, "Prefer": ""},
        params={"guild_id": f"eq.{guild_id}", "select": "canal_id"},
        timeout=10,
    )
    r.raise_for_status()
    linhas = r.json()
    return int(linhas[0]["canal_id"]) if linhas else None


def canal_configurado(guild_id: int):
    if guild_id not in _cache:
        try:
            _cache[guild_id] = _sb_get(guild_id)
        except requests.RequestException:
            return None
    return _cache[guild_id]


def pode_falar(canal) -> bool:
    """Sem canal configurado, o bot fala onde for chamado. Com canal configurado, só nele."""
    configurado = canal_configurado(canal.guild.id)
    return configurado is None or configurado == canal.id


def _gravar(guild_id: int, canal_id: int):
    requests.post(
        f"{core.SUPABASE_URL}/rest/v1/canais_fala?on_conflict=guild_id",
        headers={**core.SUPABASE_HEADERS, "Prefer": "resolution=merge-duplicates,return=minimal"},
        json={"guild_id": str(guild_id), "canal_id": str(canal_id)},
        timeout=10,
    ).raise_for_status()
    _cache[guild_id] = canal_id


async def comando_mensagens(interaction: discord.Interaction, canal: discord.TextChannel):
    """Lógica do /mensagens (só administradores)."""
    if not interaction.user.guild_permissions.administrator:
        await interaction.response.send_message("Só administradores podem usar este comando.", ephemeral=True)
        return

    if canal_suspeito(canal.name):
        await interaction.response.send_message(
            f"Não vou falar em #{canal.name}: esse nome parece armadilha (honeypot), usado para pegar bots de spam. "
            "Escolha outro canal.",
            ephemeral=True,
        )
        return

    try:
        _gravar(interaction.guild.id, canal.id)
    except requests.RequestException as e:
        await interaction.response.send_message(f"Não consegui salvar a escolha: {e}", ephemeral=True)
        return

    if interaction.channel_id != canal.id:
        aviso_aqui = f"Neste canal o bot não manda mensagens. "
    else:
        aviso_aqui = ""
    await interaction.response.send_message(
        f"{aviso_aqui}Agora o bot só fala em #{canal.name}.",
        ephemeral=True,
    )
