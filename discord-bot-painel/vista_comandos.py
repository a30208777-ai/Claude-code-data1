"""Comandos / do VISTA BOT: IA, canal de fala, convite, eventos, castigo, ban, canais e cargos.

Castigo e ban feitos AQUI também valem no site do VISTA para quem ligou o Discord no perfil
(chama o Supabase do VISTA com a chave do servidor, ROLOX_PROXY_CHAVE). O dono do VISTA nunca é banido.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import os

import discord
import requests
from discord import app_commands

import canais_fala
import chat_ias

VISTA_SUPABASE = "https://llgriaqnlcylpaxudrlg.supabase.co"
VISTA_CHAVE_PUBLICA = "sb_publishable_GFKzsWxgUtXTff5fHWVVfQ_dUKdF62n"   # chave pública (a mesma do app)
SITE = "https://rolox-gj2i.onrender.com"


def _so_admin(i: discord.Interaction) -> bool:
    return bool(i.user.guild_permissions.administrator)


def _vista_rpc(nome: str, dados: dict) -> dict | None:
    """Chama uma função do site (Supabase do VISTA) protegida pela chave do servidor."""
    chave = os.environ.get("ROLOX_PROXY_CHAVE", "")
    if not chave:
        return None
    r = requests.post(f"{VISTA_SUPABASE}/rest/v1/rpc/{nome}", timeout=15, json={**dados, "p_chave": chave},
                      headers={"apikey": VISTA_CHAVE_PUBLICA, "Authorization": f"Bearer {VISTA_CHAVE_PUBLICA}"})
    return r.json() if r.ok else None


async def sync_site(acao: str, membro_id: int, minutos: int | None = None, motivo: str = "") -> str:
    """Leva castigo/ban do Discord para o site. Devolve um texto curto para mostrar."""
    try:
        r = await asyncio.to_thread(_vista_rpc, "discord_punir", {
            "p_discord_id": str(membro_id), "p_acao": acao, "p_minutos": minutos, "p_motivo": motivo[:200]})
    except requests.RequestException:
        return ""
    if not r:
        return ""
    if r.get("username"):
        return f" (no site também: **{r['username']}**)"
    return ""


def registrar(bot) -> None:
    tree: app_commands.CommandTree = bot.tree

    # ------------------------------------------------------------ IA
    @tree.command(name="ia", description="Pergunte para a IA do VISTA")
    @app_commands.describe(pergunta="O que você quer saber?")
    async def cmd_ia(i: discord.Interaction, pergunta: str):
        if i.channel and not canais_fala.pode_falar(i.channel):
            await i.response.send_message("Aqui eu não falo. Use o canal escolhido com /mensagens.", ephemeral=True)
            return
        await i.response.defer(thinking=True)
        modelo, texto = await asyncio.to_thread(chat_ias.perguntar, pergunta)
        if not texto:
            await i.followup.send("😕 Nenhuma IA respondeu agora. Tente de novo daqui a pouco.")
            return
        await i.followup.send(f"**{i.user.display_name}:** {pergunta[:200]}\n\n{texto[:1800]}\n-# 🤖 {modelo}",
                              allowed_mentions=discord.AllowedMentions.none())

    # ------------------------------------------------------------ canal de fala
    @tree.command(name="mensagens", description="(Admin) Escolhe o único canal onde o bot fala")
    @app_commands.describe(canal="Canal onde o bot pode falar")
    async def cmd_mensagens(i: discord.Interaction, canal: discord.TextChannel):
        await canais_fala.comando_mensagens(i, canal)

    # ------------------------------------------------------------ convite
    @tree.command(name="convite", description="Cria um convite do servidor que não expira")
    async def cmd_convite(i: discord.Interaction):
        canal = i.channel if isinstance(i.channel, discord.TextChannel) else None
        if not canal:
            await i.response.send_message("Use num canal de texto.", ephemeral=True)
            return
        conv = await canal.create_invite(max_age=0, max_uses=0, unique=False, reason=f"/convite por {i.user}")
        await i.response.send_message(f"🔗 {conv.url}")

    # ------------------------------------------------------------ evento
    @tree.command(name="evento", description="(Admin) Cria um evento no servidor (horário de Brasília)")
    @app_commands.describe(nome="Nome do evento", inicio="Ex.: 25/12/2026 20:00", fim="Ex.: 26/12/2026 03:00",
                           link="Link do evento no VISTA (opcional)")
    async def cmd_evento(i: discord.Interaction, nome: str, inicio: str, fim: str, link: str = SITE):
        if not _so_admin(i):
            await i.response.send_message("Só administradores.", ephemeral=True)
            return
        br = dt.timezone(dt.timedelta(hours=-3))
        try:
            ini = dt.datetime.strptime(inicio.strip(), "%d/%m/%Y %H:%M").replace(tzinfo=br)
            fi = dt.datetime.strptime(fim.strip(), "%d/%m/%Y %H:%M").replace(tzinfo=br)
        except ValueError:
            await i.response.send_message("Use o formato `25/12/2026 20:00`.", ephemeral=True)
            return
        if fi <= ini:
            await i.response.send_message("O fim tem que ser depois do começo.", ephemeral=True)
            return
        ev = await i.guild.create_scheduled_event(name=nome[:100], start_time=ini, end_time=fi,
                                                  entity_type=discord.EntityType.external, location=link[:100],
                                                  privacy_level=discord.PrivacyLevel.guild_only,
                                                  description=f"Evento do VISTA! {link}"[:1000])
        await i.response.send_message(f"🎉 Evento criado: **{ev.name}** — {ev.url}")

    # ------------------------------------------------------------ castigo / ban
    @tree.command(name="castigo", description="(Moderação) Coloca um membro de castigo (vale no site também)")
    @app_commands.describe(membro="Quem", minutos="Quanto tempo (até 40320 = 28 dias)", motivo="Motivo")
    @app_commands.default_permissions(moderate_members=True)
    async def cmd_castigo(i: discord.Interaction, membro: discord.Member, minutos: app_commands.Range[int, 1, 40320],
                          motivo: str = "castigo pelo Discord"):
        await membro.timeout(dt.timedelta(minutes=minutos), reason=f"{i.user}: {motivo}")
        extra = await sync_site("castigo", membro.id, minutos, motivo)
        await i.response.send_message(f"🔇 {membro.mention} de castigo por {minutos} min{extra}.",
                                      allowed_mentions=discord.AllowedMentions.none())

    @tree.command(name="tirar-castigo", description="(Moderação) Tira o castigo de um membro")
    @app_commands.default_permissions(moderate_members=True)
    async def cmd_tirar_castigo(i: discord.Interaction, membro: discord.Member):
        await membro.timeout(None, reason=f"{i.user}: tirou o castigo")
        extra = await sync_site("sem_castigo", membro.id)
        await i.response.send_message(f"🔊 Castigo de {membro.mention} tirado{extra}.",
                                      allowed_mentions=discord.AllowedMentions.none())

    @tree.command(name="ban", description="(Moderação) Bane um membro (vale no site também)")
    @app_commands.default_permissions(ban_members=True)
    async def cmd_ban(i: discord.Interaction, membro: discord.Member, motivo: str = "banido pelo Discord"):
        r = await asyncio.to_thread(_vista_rpc, "discord_punir", {
            "p_discord_id": str(membro.id), "p_acao": "consultar", "p_minutos": None, "p_motivo": ""})
        if r and r.get("dono"):
            await i.response.send_message("👑 O dono do VISTA nunca pode ser banido.", ephemeral=True)
            return
        await i.guild.ban(membro, reason=f"{i.user}: {motivo}", delete_message_seconds=0)
        extra = await sync_site("ban", membro.id, None, motivo)
        await i.response.send_message(f"🔨 {membro} banido{extra}.", allowed_mentions=discord.AllowedMentions.none())

    # ------------------------------------------------------------ canais e cargos
    @tree.command(name="canal", description="(Admin) Cria um canal de texto")
    async def cmd_canal(i: discord.Interaction, nome: str, categoria: discord.CategoryChannel | None = None):
        if not _so_admin(i):
            await i.response.send_message("Só administradores.", ephemeral=True)
            return
        if canais_fala.canal_suspeito(nome):
            await i.response.send_message("Esse nome parece armadilha (honeypot). Escolha outro.", ephemeral=True)
            return
        c = await i.guild.create_text_channel(nome[:90], category=categoria, reason=f"/canal por {i.user}")
        await i.response.send_message(f"✅ Canal criado: {c.mention}")

    @tree.command(name="cargo", description="(Admin) Dá ou tira um cargo de um membro")
    @app_commands.choices(acao=[app_commands.Choice(name="dar", value="dar"), app_commands.Choice(name="tirar", value="tirar")])
    async def cmd_cargo(i: discord.Interaction, acao: app_commands.Choice[str], membro: discord.Member, cargo: discord.Role):
        if not _so_admin(i):
            await i.response.send_message("Só administradores.", ephemeral=True)
            return
        if acao.value == "dar":
            await membro.add_roles(cargo, reason=f"/cargo por {i.user}")
        else:
            await membro.remove_roles(cargo, reason=f"/cargo por {i.user}")
        await i.response.send_message(f"✅ {acao.name.capitalize()} {cargo.name} → {membro.display_name}",
                                      allowed_mentions=discord.AllowedMentions.none())

    @tree.command(name="vista", description="Links do VISTA (site, jogar, suporte)")
    async def cmd_vista(i: discord.Interaction):
        await i.response.send_message(f"🎮 **VISTA** — jogue e crie jogos grátis!\n▶ {SITE}\n🆘 {SITE}/suport\n"
                                      f"🔗 Ligue seu Discord em {SITE}/perfil")

    # ------------------------------------------------------------ ban/castigo pela tela do Discord → site
    @bot.event
    async def on_member_ban(guild: discord.Guild, user: discord.User):
        await sync_site("ban", user.id, None, "banido no Discord")

    @bot.event
    async def on_member_unban(guild: discord.Guild, user: discord.User):
        await sync_site("desban", user.id)

    @bot.event
    async def on_member_update(antes: discord.Member, depois: discord.Member):
        if antes.timed_out_until == depois.timed_out_until:
            return
        if depois.timed_out_until and depois.timed_out_until > discord.utils.utcnow():
            minutos = int((depois.timed_out_until - discord.utils.utcnow()).total_seconds() // 60) + 1
            await sync_site("castigo", depois.id, minutos, "castigo no Discord")
        else:
            await sync_site("sem_castigo", depois.id)
