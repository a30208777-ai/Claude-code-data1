"""Como o VISTA roda os jogos no celular.

O APK já vem com o Python (o runtime do Flet vai dentro do app). O 3D dos jogos roda num site:
  • 📱 Termux (recomendado): o VISTA roda NO PRÓPRIO celular (servidor local no Termux) → liso, sem travar.
  • ☁️ Nuvem: o navegador do app abre o site do VISTA na internet → mais simples, mas trava de vez em quando.
"""
from __future__ import annotations

from urllib.parse import urlsplit, urlunsplit

import httpx

from . import config

TERMUX = "com.termux"
LINK_TERMUX = "https://f-droid.org/packages/com.termux/"     # o Termux da Play Store é antigo e não funciona
PORTA_LOCAL = 8550
SITE_LOCAL = f"http://localhost:{PORTA_LOCAL}"
RAMO = "claude/rolox-arquitetura-v2-review-n5kxxe"
COMANDO_TERMUX = (
    "pkg install -y python git && "
    f"[ -d vista ] || git clone --depth 1 -b {RAMO} https://github.com/a30208777-ai/Claude-code-data1 vista; "
    "cd vista && git pull -q; cd Rolox-App/flask && pip install -q -r requirements.txt && python app.py"
)
MODOS = {"termux": "📱 Termux (liso)", "nuvem": "☁️ Nuvem (pode travar)"}


def _jnius():
    from jnius import autoclass  # type: ignore   # só existe no Android
    return autoclass


def _activity():
    import os
    autoclass = _jnius()
    host = autoclass(os.environ.get("MAIN_ACTIVITY_HOST_CLASS_NAME", "com.flet.serious_python_android.PythonActivity"))
    return host.mActivity


def termux_instalado() -> bool:
    """True se o Termux está no celular (fora do Android: False)."""
    try:
        _activity().getPackageManager().getPackageInfo(TERMUX, 0)
        return True
    except Exception:
        return False


def abrir_termux() -> bool:
    try:
        act = _activity()
        intent = act.getPackageManager().getLaunchIntentForPackage(TERMUX)
        if intent is None:
            return False
        act.startActivity(intent)
        return True
    except Exception:
        return False


async def servidor_local_ligado(transport=None) -> bool:
    """O VISTA está rodando no Termux deste celular?"""
    try:
        async with httpx.AsyncClient(timeout=1.5, transport=transport) as c:
            r = await c.get(f"{SITE_LOCAL}/saude")
        return r.status_code == 200
    except httpx.HTTPError:
        return False


def para_modo(url: str, modo: str) -> str:
    """Troca o endereço do site pelo do modo: Termux → localhost; Nuvem → site + ?nuvem=1 (antes do #)."""
    p = urlsplit(url)
    if modo == "termux":
        base = urlsplit(SITE_LOCAL)
        return urlunsplit((base.scheme, base.netloc, p.path, p.query, p.fragment))
    consulta = (p.query + "&" if p.query else "") + "nuvem=1"
    return urlunsplit((p.scheme, p.netloc, p.path, consulta, p.fragment))


def site_da_nuvem() -> str:
    return config.SITE_URL
