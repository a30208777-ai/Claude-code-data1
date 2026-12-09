// Vista Studio — modelos prontos para começar um jogo ("Novo").

import { Color3, Vector3, criar, mundoInicial } from "./motor.js";

function peca(pai, nome, pos, tam, cor, extra = {}) {
  const p = criar(extra.classe || "Part");
  p.Name = nome; p.Anchored = true;
  p.Size = Vector3.de(tam); p.Position = Vector3.de(pos); p.Color = Color3.fromHex(cor);
  for (const [k, v] of Object.entries(extra)) if (k !== "classe") p[k] = v;
  p.Parent = pai;
  return p;
}

function script(classe, pai, nome, lang, codigo) {
  const s = criar(classe);
  s.Name = nome;
  s.Source = `_++linguagemprogroma++_ = ${lang}\n${codigo.trim()}\n`;
  s.Parent = pai;
  return s;
}

function vazio() { return mundoInicial(); }

function obby() {
  const m = mundoInicial();
  const w = m.workspace;
  w.Chao.Color = Color3.fromHex("#37474f");
  const fase = criar("Folder"); fase.Name = "Plataformas"; fase.Parent = w;
  const lavas = criar("Folder"); lavas.Name = "Lavas"; lavas.Parent = w;
  // lava em todo o caminho; plataformas por cima
  peca(lavas, "LavaGrande", [0, 0.6, -60], [40, 0.4, 100], "#ff5722");
  const passos = [[0, 2, -14], [5, 4, -22], [-2, 6, -30], [-8, 8, -38], [-2, 9, -48], [6, 10, -57], [6, 12, -67], [0, 13, -77], [0, 14, -88]];
  passos.forEach(([x, y, z], i) => peca(fase, `Plataforma${i + 1}`, [x, y, z], [6, 1, 6], i % 2 ? "#29b6f6" : "#ab47bc"));
  peca(fase, "Barreira", [6, 13.5, -62], [8, 2, 1], "#ffca28", { CanCollide: true });
  peca(lavas, "LavaMovel", [0, 15, -82], [6, 1, 1], "#ff5722");
  const cp = peca(w, "Checkpoint", [-2, 9.6, -48], [6, 0.2, 6], "#66bb6a", { CanCollide: false });
  cp.Transparency = 0.3;
  peca(w, "Chegada", [0, 15, -98], [10, 1, 10], "#ffd600", { classe: "SpawnLocation" }).Name = "Chegada";

  script("LocalScript", m.game.StarterPlayer.StarterPlayerScripts, "Obby", "lua", `
-- Obby: lava mata, checkpoint salva, chegada mostra o tempo. (Luau: tipos, +=, \`texto {valor}\`)
local jogador = game.Players.LocalPlayer
local tempo: number = 0
local terminou = false
local checkpoint: Vector3? = nil

-- placar (leaderstats): aparece na tela e vira o recorde no site
local stats = Instance.new("Folder", jogador)
stats.Name = "leaderstats"
local vitorias = Instance.new("IntValue", stats)
vitorias.Name = "Vitórias"

local function eDoJogador(peca): boolean
  return peca.Parent == jogador.Character
end

for _, lava in ipairs(workspace.Lavas:GetChildren()) do
  lava.Touched:Connect(function(outro)
    if eDoJogador(outro) then
      jogador.Character.Humanoid.Health = 0
    end
  end)
end

workspace.Checkpoint.Touched:Connect(function(outro)
  if eDoJogador(outro) and checkpoint == nil then
    checkpoint = workspace.Checkpoint.Position + Vector3.new(0, 4, 0)
    print("✅ Checkpoint salvo!")
  end
end)

jogador.Character.Humanoid.Died:Connect(function()
  print("🔥 Caiu na lava! Tente de novo.")
  if checkpoint then
    task.delay(2.1, function()
      jogador.Character.HumanoidRootPart.Position = checkpoint
    end)
  end
end)

workspace.Chegada.Touched:Connect(function(outro)
  if eDoJogador(outro) and not terminou then
    terminou = true
    vitorias.Value += 1
    print(\`🏁 Você chegou em {math.floor(tempo * 10) / 10} segundos!\`)
  end
end)

game:GetService("RunService").Heartbeat:Connect(function(dt)
  if not terminou then tempo += dt end
end)

-- a lava móvel vai e volta
local lavaMovel = workspace.Lavas.LavaMovel
local x = 0
while true do
  x += 0.25
  lavaMovel.Position = Vector3.new(math.sin(x) * 4, 15, -82)
  wait(0.03)
end
`);
  return m;
}

function moedas() {
  const m = mundoInicial();
  const w = m.workspace;
  const pasta = criar("Folder"); pasta.Name = "Moedas"; pasta.Parent = w;
  const pontos = [[8, 2, -8], [-8, 2, -8], [12, 2, 6], [-12, 2, 6], [0, 2, -16], [16, 2, -16], [-16, 2, -16], [0, 6, -26], [6, 2, 14], [-6, 2, 14]];
  pontos.forEach((p, i) => peca(pasta, `Moeda${i + 1}`, p, [2, 0.5, 2], "#ffd600", { Shape: "Cylinder", CanCollide: false, Rotation: new Vector3(90, 0, 0) }));
  peca(w, "Rampa", [0, 2, -22], [8, 1, 8], "#8d6e63");
  peca(w, "Torre", [0, 4.5, -26], [6, 1, 6], "#8d6e63");
  script("Script", m.game.ServerScriptService, "Moedas", "python", `
# Coleta de moedas (Python): cada moeda vale 1 ponto e volta depois de 5 segundos.
# O placar fica em leaderstats (aparece na tela e vira recorde no site).
Players = game.GetService("Players")

def criar_placar(jogador):
    if jogador.FindFirstChild("leaderstats"):
        return
    stats = Instance.new("Folder", jogador)
    stats.Name = "leaderstats"
    moedas = Instance.new("IntValue", stats)
    moedas.Name = "Moedas"

for j in Players.GetChildren():
    criar_placar(j)
Players.PlayerAdded.Connect(criar_placar)

def conectar(moeda):
    async def pegou(outro):
        personagem = outro.Parent
        if moeda.Transparency > 0 or not personagem.FindFirstChildOfClass("Humanoid"):
            return
        jogador = Players.FindFirstChild(personagem.Name)   # outros jogadores da rede não contam aqui
        if not jogador or not jogador.FindFirstChild("leaderstats"):
            return
        jogador.leaderstats.Moedas.Value += 1
        print(f"🪙 {jogador.Name}: {jogador.leaderstats.Moedas.Value} moedas")
        moeda.Transparency = 1
        await wait(5)
        moeda.Transparency = 0
    moeda.Touched.Connect(pegou)

for moeda in workspace.Moedas.GetChildren():
    conectar(moeda)

# as moedas giram (Vector3 com operadores no Python)
def girar(dt):
    for moeda in workspace.Moedas.GetChildren():
        moeda.Rotation = moeda.Rotation + Vector3.new(0, 0, 180 * dt)

game.GetService("RunService").Heartbeat.Connect(girar)
print("Pegue as 10 moedas!")
`);
  return m;
}


// ------------------------------------------------------------------ 🔪 Mistério do Assassino
// Gênero "assassino, xerife e inocentes": a cada rodada um jogador vira 🔪 assassino, outro 🔫 xerife e o
// resto 😇 inocentes. Assassino elimina de perto; xerife atira de longe (se acertar um inocente, ele também cai
// e a arma fica no chão para um inocente pegar). Script (Python) = regras no anfitrião; LocalScript = tela.

const SERVIDOR_MISTERIO = `
# 🔪 Mistério do Assassino (regras da rodada, roda no anfitrião)
import random
rede = game.GetService("Rede")
Players = game.GetService("Players")

LOBBY = workspace.Lobby.Position + Vector3.new(0, 4, 0)
SPAWNS = [p.Position + Vector3.new(0, 3, 0) for p in workspace.Entradas.GetChildren()]
DURACAO = 150
papeis = {}
vivos = set()
rodando = False

def jogadores():
    return [j for j in Players.GetChildren() if j.Character and j.Character.FindFirstChild("HumanoidRootPart")]

def pos(j):
    return j.Character.HumanoidRootPart.Position

def dist(a, b):
    return ((a.X - b.X) ** 2 + (a.Y - b.Y) ** 2 + (a.Z - b.Z) ** 2) ** 0.5

def por_nome(nome):
    for j in jogadores():
        if j.Name == nome:
            return j
    return None

def ir(j, v):
    rede.ParaJogador(j, "ir", f"{v.X},{v.Y},{v.Z}")

def eliminar(nome, motivo):
    if nome not in vivos:
        return
    vivos.discard(nome)
    j = por_nome(nome)
    if j:
        rede.ParaJogador(j, "morrer", motivo)
    rede.ParaTodos("aviso", f"💀 {nome} foi eliminado")

def assassino():
    for n, p in papeis.items():
        if p == "assassino":
            return n
    return None

def vencedor():
    a = assassino()
    if a not in vivos:
        return "🎉 Os inocentes venceram! O assassino era " + str(a)
    if vivos == {a}:
        return "🔪 O assassino " + str(a) + " venceu!"
    return None

def mais_perto(j, alcance):
    melhor, d_melhor = None, alcance
    for outro in jogadores():
        if outro.Name == j.Name or outro.Name not in vivos:
            continue
        d = dist(pos(j), pos(outro))
        if d <= d_melhor:
            melhor, d_melhor = outro, d
    return melhor

def recebeu(j, nome, dados):
    if not rodando or j.Name not in vivos:
        return
    papel = papeis.get(j.Name)
    if nome == "atacar" and papel == "assassino":
        alvo = mais_perto(j, 6)
        if alvo:
            eliminar(alvo.Name, "🔪 O assassino te pegou!")
    elif nome == "atirar" and papel == "xerife":
        alvo = mais_perto(j, 30)
        if not alvo:
            rede.ParaJogador(j, "aviso", "Ninguém perto o bastante")
            return
        if papeis.get(alvo.Name) == "assassino":
            eliminar(alvo.Name, "🔫 O xerife te acertou!")
        else:
            eliminar(alvo.Name, "🔫 O xerife errou de pessoa...")
            arma = workspace.ArmaCaida
            arma.Position = pos(j)
            arma.Transparency = 0
            papeis[j.Name] = "inocente"
            eliminar(j.Name, "😵 Você acertou um inocente e caiu junto!")
    elif nome == "pegar" and papel == "inocente":
        arma = workspace.ArmaCaida
        if arma.Transparency < 1 and dist(pos(j), arma.Position) < 6:
            arma.Transparency = 1
            papeis[j.Name] = "xerife"
            rede.ParaJogador(j, "papel", "xerife")
            rede.ParaTodos("aviso", "🦸 Um inocente pegou a arma!")

rede.Recebido.Connect(recebeu)

async def rodadas():
    global rodando
    while True:
        lista = jogadores()
        if len(lista) < 2:
            rede.ParaTodos("status", "⏳ Esperando jogadores (mínimo 2)...")
            await wait(3)
            continue
        for s in range(10, 0, -1):
            rede.ParaTodos("status", f"🔪 A rodada começa em {s}...")
            await wait(1)
        lista = jogadores()
        if len(lista) < 2:
            continue
        random.shuffle(lista)
        papeis.clear()
        vivos.clear()
        workspace.ArmaCaida.Transparency = 1
        for i, j in enumerate(lista):
            papel = "assassino" if i == 0 else ("xerife" if i == 1 else "inocente")
            papeis[j.Name] = papel
            vivos.add(j.Name)
            rede.ParaJogador(j, "papel", papel)
            ir(j, SPAWNS[i % len(SPAWNS)])
        rodando = True
        fim = None
        for t in range(DURACAO, 0, -1):
            rede.ParaTodos("status", f"⏱️ {t}s · vivos: {len(vivos)}")
            fim = vencedor()
            if fim:
                break
            await wait(1)
        rodando = False
        rede.ParaTodos("fim", fim or "🎉 O tempo acabou: os inocentes sobreviveram!")
        for j in jogadores():
            ir(j, LOBBY)
        await wait(7)

task.spawn(rodadas)
`;

const TELA_MISTERIO = `
-- 🔪 Mistério do Assassino: tela, botões e o que acontece com VOCÊ
local tela = game:GetService("Tela")
local rede = game:GetService("Rede")
local eu = game.Players.LocalPlayer
local papel = "lobby"
local NOMES = { assassino = "🔪 Você é o ASSASSINO! Elimine todos sem ser pego.",
                xerife = "🔫 Você é o XERIFE! Ache o assassino e atire nele.",
                inocente = "😇 Você é INOCENTE! Fuja do assassino e ajude o xerife." }

local function botoes()
  tela:Remover("atacar"); tela:Remover("atirar"); tela:Remover("pegar")
  if papel == "assassino" then tela:Botao("atacar", "🔪 Atacar", "direita")
  elseif papel == "xerife" then tela:Botao("atirar", "🔫 Atirar", "direita")
  elseif papel == "inocente" then tela:Botao("pegar", "🤚 Pegar arma", "direita") end
  local rotulo = ({ assassino = "🔪 Assassino", xerife = "🔫 Xerife", inocente = "😇 Inocente",
                    fantasma = "👻 Eliminado", lobby = "🏠 Lobby" })[papel] or papel
  tela:Texto("papel", rotulo, "baixo")
end

tela.Clicado:Connect(function(id)
  if id == "atacar" or id == "atirar" or id == "pegar" then rede:ParaServidor(id, true) end
end)

rede.RecebidoDoServidor:Connect(function(nome, d)
  if nome == "papel" then
    papel = d; botoes(); tela:Aviso(NOMES[d] or d, 4)
  elseif nome == "ir" then
    local x, y, z = string.match(d, "([^,]+),([^,]+),([^,]+)")
    eu.Character.HumanoidRootPart.Position = Vector3.new(tonumber(x), tonumber(y), tonumber(z))
  elseif nome == "morrer" then
    papel = "fantasma"; botoes(); tela:Aviso(d .. " Espere a próxima rodada.", 3)
    eu.Character.Humanoid.Health = 0
  elseif nome == "status" then tela:Texto("status", d, "topo")
  elseif nome == "aviso" then tela:Aviso(d, 2)
  elseif nome == "fim" then papel = "lobby"; botoes(); tela:Aviso(d, 5)
  end
end)
botoes()
`;

function baseMisterio({ cenario, chao, parede, hora, comodos, moveis }) {
  const m = mundoInicial();
  const w = m.workspace;
  w.Chao.Color = Color3.fromHex(chao);
  w.Chao.Size = new Vector3(80, 1, 80);
  m.game.Ceu.Hora = hora;
  // lobby no alto (ninguém vê a partida de lá) — é onde todo mundo nasce e volta
  const lobby = peca(w, "Lobby", [0, 40, 70], [24, 1, 24], "#311b92");
  w.SpawnLocation.Position = new Vector3(0, 41, 70);
  for (const [x, z, sx, sz] of [[0, 58, 24, 1], [0, 82, 24, 1], [-12, 70, 1, 24], [12, 70, 1, 24]]) {
    peca(w, "ParedeLobby", [x, 44, z], [sx, 8, sz], "#4527a0");
  }
  peca(w, "PlacaLobby", [0, 47, 58.6], [14, 3, 0.2], "#ffd600", { Material: "Neon" });
  void lobby;
  // paredes de fora
  const paredes = criar("Folder"); paredes.Name = "Paredes"; paredes.Parent = w;
  for (const [x, z, sx, sz] of [[0, -40, 80, 1], [0, 40, 80, 1], [-40, 0, 1, 80], [40, 0, 1, 80]]) {
    peca(paredes, "Externa", [x, 5, z], [sx, 10, sz], parede);
  }
  // cômodos (paredes internas com portas)
  for (const [x, z, sx, sz] of comodos) peca(paredes, "Interna", [x, 4, z], [sx, 8, sz], parede);
  const mov = criar("Folder"); mov.Name = "Moveis"; mov.Parent = w;
  for (const [nome, pos, tam, cor, mat] of moveis) peca(mov, nome, pos, tam, cor, mat ? { Material: mat } : {});
  // onde cada um começa a rodada
  const ent = criar("Folder"); ent.Name = "Entradas"; ent.Parent = w;
  [[-30, -30], [30, -30], [-30, 30], [30, 30], [0, -30], [0, 30], [-30, 0], [30, 0], [0, 0], [15, 15]]
    .forEach(([x, z], i) => { const e = peca(ent, `Entrada${i + 1}`, [x, 0.05, z], [3, 0.1, 3], "#000000", { CanCollide: false }); e.Transparency = 1; });
  const arma = peca(w, "ArmaCaida", [0, 1, 0], [1.5, 0.6, 0.4], "#9e9e9e", { CanCollide: false, Material: "Metal" });
  arma.Transparency = 1;
  script("Script", m.game.ServerScriptService, "Rodadas", "python", SERVIDOR_MISTERIO);
  script("LocalScript", m.game.StarterPlayer.StarterPlayerScripts, "TelaMisterio", "lua", TELA_MISTERIO);
  void cenario;
  return m;
}

function misterioMansao() {
  return baseMisterio({
    cenario: "mansao", chao: "#5d4037", parede: "#d7ccc8", hora: 21,
    comodos: [[-20, -10, 38, 1], [20, 10, 38, 1], [0, -25, 1, 28], [0, 25, 1, 28], [-25, 20, 1, 18], [25, -20, 1, 18]],
    moveis: [
      ["Mesa", [-28, 1.5, -28], [8, 1, 4], "#795548", "Madeira"], ["Sofa", [28, 1, 28], [8, 2, 3], "#8e24aa", "Tecido"],
      ["Estante", [-38, 4, 10], [1.5, 8, 10], "#4e342e", "Madeira"], ["Cama", [30, 1, -30], [6, 1.5, 8], "#1565c0", "Tecido"],
      ["Piano", [10, 2, -32], [6, 3, 4], "#212121", "Plastico"], ["Lustre", [0, 9, 0], [3, 0.5, 3], "#ffd54f", "Neon"],
      ["Caixa1", [15, 1, 30], [3, 2, 3], "#a1887f", "Madeira"], ["Caixa2", [-15, 1, 30], [3, 2, 3], "#a1887f", "Madeira"],
    ],
  });
}

function misterioEscola() {
  return baseMisterio({
    cenario: "escola", chao: "#90a4ae", parede: "#fff3e0", hora: 23,
    comodos: [[-20, 0, 1, 60], [20, 0, 1, 60], [-30, -15, 20, 1], [30, -15, 20, 1], [-30, 15, 20, 1], [30, 15, 20, 1]],
    moveis: [
      ["Lousa", [-39, 4, -28], [0.5, 4, 10], "#1b5e20", "Concreto"], ["Mesa1", [-30, 1.2, -28], [3, 1, 2], "#8d6e63", "Madeira"],
      ["Mesa2", [-30, 1.2, -22], [3, 1, 2], "#8d6e63", "Madeira"], ["Armario", [39, 4, 0], [1.5, 8, 12], "#607d8b", "Metal"],
      ["Bebedouro", [0, 1.5, 38], [2, 3, 1.5], "#b0bec5", "Metal"], ["Luz1", [0, 9, -20], [6, 0.3, 1], "#e1f5fe", "Neon"],
      ["Luz2", [0, 9, 20], [6, 0.3, 1], "#e1f5fe", "Neon"], ["Quadra", [30, 0.05, 28], [16, 0.1, 22], "#ef6c00", "Plastico"],
    ],
  });
}

export const MODELOS = [
  { id: "vazio", nome: "Vazio", descricao: "Chão e ponto de nascimento.", criar: vazio },
  { id: "obby", nome: "Obby (parkour)", descricao: "Plataformas sobre lava, checkpoint e cronômetro (Luau).", criar: obby },
  { id: "moedas", nome: "Coleta de moedas", descricao: "Moedas que giram e contam pontos (Python).", criar: moedas },
  { id: "misterio", nome: "🔪 Mistério na Mansão", descricao: "Assassino, xerife e inocentes numa mansão à noite (2+ jogadores).", criar: misterioMansao },
  { id: "misterio_escola", nome: "🔪 Mistério na Escola", descricao: "Assassino, xerife e inocentes numa escola vazia de madrugada.", criar: misterioEscola },
];
