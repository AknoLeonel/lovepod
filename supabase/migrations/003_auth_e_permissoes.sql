-- =====================================================================
-- LOVEPOD - migração 003: login de verdade (Supabase Auth) e permissões
--
-- Rode UMA vez no SQL Editor do Supabase, JUNTO com a publicação do
-- código novo (o código antigo grava com a chave pública e para de
-- funcionar depois desta migração). Veja o passo a passo no README.
--
-- Depois desta migração:
--   * visitante (chave anon): só LÊ cidades ativas, produtos, sabores,
--     preços por cidade e estoque. Não grava nada e não vê vendas.
--   * vendedor (usuário logado com papel 'vendedor'): lê o catálogo e
--     registra vendas pela função registrar_venda(), que dá baixa no
--     estoque e grava a venda numa única transação.
--   * admin (usuário logado com papel 'admin'): faz tudo.
--   * usuário logado SEM perfil: mesmo acesso de um visitante.
-- =====================================================================

-- ---------- Perfis (papel de cada usuário do Supabase Auth) ----------
create table if not exists public.perfis (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  nome       text not null,
  papel      text not null check (papel in ('admin', 'vendedor')),
  created_at timestamptz not null default now()
);

-- Quem fez a venda (o nome continua em vendedor_nome para o histórico)
alter table public.vendas
  add column if not exists vendedor_id uuid references auth.users (id) on delete set null;

-- Papel do usuário logado (null para visitante ou usuário sem perfil).
-- security definer para poder ler perfis sem depender das regras dela.
create or replace function public.papel_atual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.papel from public.perfis p where p.user_id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.papel_atual() = 'admin', false)
$$;

-- ---------- Limpa as permissões antigas (tudo liberado) ----------
do $$
declare t text;
begin
  foreach t in array array['cidades', 'produtos', 'produto_precos', 'sabores', 'estoque', 'vendas', 'perfis'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists acesso_publico on public.%I', t);
    execute format('drop policy if exists leitura_publica on public.%I', t);
    execute format('drop policy if exists admin_tudo on public.%I', t);
  end loop;
end $$;
drop policy if exists perfil_proprio on public.perfis;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on function public.papel_atual() from anon, authenticated, public;
revoke all on function public.is_admin()    from anon, authenticated, public;

-- Tabelas criadas no futuro também nascem fechadas
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

-- ---------- Visitante: só leitura do catálogo ----------
grant usage on schema public to anon, authenticated;
grant select on public.cidades, public.produtos, public.sabores, public.produto_precos, public.estoque
  to anon, authenticated;

create policy leitura_publica on public.cidades
  for select to anon, authenticated using (ativa);
create policy leitura_publica on public.produtos
  for select to anon, authenticated using (true);
create policy leitura_publica on public.sabores
  for select to anon, authenticated using (true);
create policy leitura_publica on public.produto_precos
  for select to anon, authenticated using (true);
create policy leitura_publica on public.estoque
  for select to anon, authenticated using (true);

-- ---------- Admin: tudo ----------
-- O privilégio vai para todo usuário logado, mas as regras (RLS) só
-- deixam passar quem tem papel 'admin' em perfis.
grant select, insert, update, delete
  on public.cidades, public.produtos, public.sabores, public.produto_precos, public.estoque, public.vendas, public.perfis
  to authenticated;
grant usage, select on all sequences in schema public to authenticated;

do $$
declare t text;
begin
  foreach t in array array['cidades', 'produtos', 'produto_precos', 'sabores', 'estoque', 'vendas', 'perfis'] loop
    execute format(
      'create policy admin_tudo on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Cada usuário pode ler o próprio perfil (para a tela saber o papel dele)
create policy perfil_proprio on public.perfis
  for select to authenticated using (user_id = auth.uid());

grant execute on function public.papel_atual() to authenticated;
grant execute on function public.is_admin()    to authenticated;

-- ---------- Venda: baixa de estoque + registro, tudo ou nada ----------
-- p_itens: [{"estoque_id": 1, "quantidade": 2}, ...]
-- O preço vem do banco (preço da cidade ou preço padrão do produto), não
-- da tela; o desconto é rateado entre os itens proporcionalmente.
-- vendas.valor_total = valor UNITÁRIO realmente cobrado.
create or replace function public.registrar_venda(
  p_cidade_id        bigint,
  p_itens            jsonb,
  p_desconto         numeric,
  p_metodo_pagamento text
)
returns setof public.vendas
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_papel    text := public.papel_atual();
  v_nome     text;
  v_subtotal numeric := 0;
  v_desconto numeric := coalesce(p_desconto, 0);
  r          record;
begin
  if v_papel is null or v_papel not in ('admin', 'vendedor') then
    raise exception 'Acesso negado: faça login como vendedor.' using errcode = '42501';
  end if;

  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Carrinho vazio.' using errcode = '22023';
  end if;

  if coalesce(trim(p_metodo_pagamento), '') = '' then
    raise exception 'Informe a forma de pagamento.' using errcode = '22023';
  end if;

  perform 1 from public.cidades c where c.id = p_cidade_id and c.ativa for share;
  if not found then
    raise exception 'Esta cidade foi desativada pelo administrador. Nenhuma venda foi registrada.' using errcode = '22023';
  end if;

  select p.nome into v_nome from public.perfis p where p.user_id = auth.uid();

  -- Junta itens repetidos, trava as linhas de estoque e confere tudo
  create temporary table if not exists pg_temp.itens_venda (
    estoque_id bigint primary key,
    quantidade integer not null,
    produto_id bigint,
    sabor_id   bigint,
    sabor_nome text,
    preco      numeric
  ) on commit drop;
  truncate pg_temp.itens_venda;

  insert into pg_temp.itens_venda (estoque_id, quantidade)
  select (i ->> 'estoque_id')::bigint, sum((i ->> 'quantidade')::integer)
  from jsonb_array_elements(p_itens) i
  group by 1;

  if exists (select 1 from pg_temp.itens_venda where estoque_id is null or quantidade is null or quantidade <= 0) then
    raise exception 'Item do carrinho inválido.' using errcode = '22023';
  end if;

  -- Trava as linhas de estoque (sempre na mesma ordem, para não dar deadlock
  -- entre dois vendedores) até o fim da transação
  perform 1 from public.estoque e
    where e.id in (select iv.estoque_id from pg_temp.itens_venda iv)
    order by e.id
    for update;

  if exists (
    select 1 from pg_temp.itens_venda iv
    where not exists (select 1 from public.estoque e where e.id = iv.estoque_id)
  ) then
    raise exception 'Um item do carrinho não existe mais no estoque.' using errcode = 'P0001', hint = 'estoque_insuficiente';
  end if;

  for r in
    select iv.estoque_id, iv.quantidade, e.quantidade as disponivel, e.cidade_id, e.produto_id, e.sabor_id,
           s.nome as sabor_nome, coalesce(pp.preco, pr.preco) as preco
    from pg_temp.itens_venda iv
    join public.estoque e              on e.id = iv.estoque_id
    join public.sabores s              on s.id = e.sabor_id
    join public.produtos pr            on pr.id = e.produto_id
    left join public.produto_precos pp on pp.produto_id = e.produto_id and pp.cidade_id = e.cidade_id
    order by iv.estoque_id
  loop
    if r.cidade_id <> p_cidade_id then
      raise exception 'Item do carrinho não pertence a esta cidade.' using errcode = '22023';
    end if;
    if r.disponivel < r.quantidade then
      raise exception 'Estoque insuficiente: %', r.sabor_nome using errcode = 'P0001', hint = 'estoque_insuficiente';
    end if;
    update pg_temp.itens_venda
      set produto_id = r.produto_id, sabor_id = r.sabor_id, sabor_nome = r.sabor_nome, preco = r.preco
      where estoque_id = r.estoque_id;
    v_subtotal := v_subtotal + r.preco * r.quantidade;
  end loop;

  if v_desconto < 0 or v_desconto > v_subtotal then
    raise exception 'O desconto precisa ficar entre 0 e o subtotal da venda.' using errcode = '22023';
  end if;

  update public.estoque e
    set quantidade = e.quantidade - iv.quantidade
    from pg_temp.itens_venda iv
    where e.id = iv.estoque_id;

  return query
  with inseridas as (
    insert into public.vendas
      (cidade_id, produto_id, sabor_id, vendedor_nome, vendedor_id, quantidade, valor_total, metodo_pagamento)
    select
      p_cidade_id, iv.produto_id, iv.sabor_id, coalesce(v_nome, 'sem nome'), auth.uid(), iv.quantidade,
      round(
        (iv.preco * iv.quantidade
          - case when v_subtotal > 0 then v_desconto * (iv.preco * iv.quantidade) / v_subtotal else 0 end
        ) / iv.quantidade, 4),
      trim(p_metodo_pagamento)
    from pg_temp.itens_venda iv
    order by iv.estoque_id
    returning *
  )
  select * from inseridas;
end;
$$;

revoke all on function public.registrar_venda(bigint, jsonb, numeric, text) from public, anon;
grant execute on function public.registrar_venda(bigint, jsonb, numeric, text) to authenticated;

-- Recarrega o cache da API para ela enxergar a tabela e a função novas
notify pgrst, 'reload schema';
