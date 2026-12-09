import asyncio

import httpx

from rolox import modo_jogo


def test_modo_muda_o_endereco_e_mantem_o_token_no_hash():
    url = "https://rolox-gj2i.onrender.com/app/entrar#t=abc&mapa=1"
    assert modo_jogo.para_modo(url, "nuvem") == "https://rolox-gj2i.onrender.com/app/entrar?nuvem=1#t=abc&mapa=1"
    assert modo_jogo.para_modo(url, "termux") == "http://localhost:8550/app/entrar#t=abc&mapa=1"


def test_fora_do_android_nao_tem_termux():
    assert modo_jogo.termux_instalado() is False
    assert modo_jogo.abrir_termux() is False


def test_comando_do_termux_liga_o_vista():
    c = modo_jogo.COMANDO_TERMUX
    assert "pkg install" in c and "python app.py" in c and "git clone" in c


def test_servidor_local():
    ok = httpx.MockTransport(lambda r: httpx.Response(200, text="ok"))
    fora = httpx.MockTransport(lambda r: (_ for _ in ()).throw(httpx.ConnectError("x")))
    assert asyncio.run(modo_jogo.servidor_local_ligado(ok)) is True
    assert asyncio.run(modo_jogo.servidor_local_ligado(fora)) is False
