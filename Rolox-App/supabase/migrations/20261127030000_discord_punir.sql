-- 🤖 VISTA BOT: castigo/ban feito no Discord vale no site (para quem ligou o Discord no perfil).
-- Só o bot (com a chave do servidor, proxy_chave) chama. O dono do VISTA nunca é banido.
create or replace function public.discord_punir(p_discord_id text, p_acao text, p_minutos int, p_motivo text, p_chave text)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid; nome text; eh_dono boolean;
begin
  if p_chave is null or p_chave is distinct from (select valor from public.config_servidor where config_servidor.nome = 'proxy_chave') then
    raise exception 'chave inválida' using errcode = '42501';
  end if;
  select v.user_id, p.username into uid, nome from public.discord_vinculos v join public.perfis p on p.id = v.user_id
   where v.discord_id = p_discord_id;
  if uid is null then return json_build_object('ligado', false); end if;
  eh_dono := exists (select 1 from public.config_servidor where config_servidor.nome = 'dono_username' and valor = nome);
  if p_acao = 'consultar' then
    return json_build_object('ligado', true, 'username', nome, 'dono', eh_dono);
  elsif p_acao = 'ban' then
    if eh_dono then return json_build_object('ligado', true, 'username', nome, 'dono', true, 'feito', false); end if;
    update public.perfis set banido = true, motivo_ban = left(coalesce(nullif(trim(p_motivo), ''), 'banido pelo Discord'), 200)
     where id = uid;
  elsif p_acao = 'desban' then
    update public.perfis set banido = false, motivo_ban = null where id = uid;
  elsif p_acao = 'castigo' then
    if eh_dono then return json_build_object('ligado', true, 'username', nome, 'dono', true, 'feito', false); end if;
    update public.perfis set sem_chat_ate = now() + make_interval(mins => greatest(1, least(coalesce(p_minutos, 60), 525600))),
           sem_chat_motivo = left(coalesce(nullif(trim(p_motivo), ''), 'castigo pelo Discord'), 200) where id = uid;
  elsif p_acao = 'sem_castigo' then
    update public.perfis set sem_chat_ate = null, sem_chat_motivo = null where id = uid;
  else
    raise exception 'ação inválida';
  end if;
  return json_build_object('ligado', true, 'username', nome, 'dono', eh_dono, 'feito', true);
end $$;

-- canal onde o bot pode falar (/mensagens)
create table if not exists public.canais_fala (
  guild_id text primary key,
  canal_id text not null
);
alter table public.canais_fala enable row level security;
