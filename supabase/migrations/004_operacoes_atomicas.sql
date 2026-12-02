-- =====================================================================
-- LOVEPOD - migração 004: operações de estoque atômicas
--
-- Rode UMA vez no SQL Editor do Supabase ANTES de publicar o código novo.
-- Só ACRESCENTA funções e uma regra de leitura: o site atual continua
-- funcionando normalmente depois de rodar.
--
-- Por quê: o painel lia a quantidade, somava no navegador e gravava o
-- resultado. Se uma venda acontecesse no meio, ela era "apagada" do
-- estoque. Agora a conta é feita dentro do banco, numa única operação.
-- =====================================================================

-- ---------- Somar/subtrair estoque (entrada, ajuste rápido) ----------
-- Cria a linha de estoque se ainda não existir. Nunca deixa ficar negativo.
create or replace function public.ajustar_estoque(
  p_cidade_id  bigint,
  p_produto_id bigint,
  p_sabor_id   bigint,
  p_delta      integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nova integer;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if p_delta is null or p_delta = 0 then
    raise exception 'Informe uma quantidade diferente de zero.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.sabores s where s.id = p_sabor_id and s.produto_id = p_produto_id) then
    raise exception 'Este sabor não pertence a este produto.' using errcode = '22023';
  end if;

  insert into public.estoque as e (cidade_id, produto_id, sabor_id, quantidade)
  values (p_cidade_id, p_produto_id, p_sabor_id, greatest(p_delta, 0))
  on conflict (cidade_id, produto_id, sabor_id)
  do update set quantidade = e.quantidade + p_delta
  returning e.quantidade into v_nova;

  if v_nova < 0 then
    raise exception 'O estoque não pode ficar negativo.' using errcode = '22023';
  end if;
  return v_nova;
end;
$$;

-- ---------- Excluir venda devolvendo ao estoque ----------
create or replace function public.excluir_venda(p_venda_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.vendas%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;

  delete from public.vendas where id = p_venda_id returning * into v;
  if not found then
    raise exception 'Venda não encontrada (talvez já tenha sido excluída).' using errcode = 'P0002';
  end if;

  insert into public.estoque as e (cidade_id, produto_id, sabor_id, quantidade)
  values (v.cidade_id, v.produto_id, v.sabor_id, v.quantidade)
  on conflict (cidade_id, produto_id, sabor_id)
  do update set quantidade = e.quantidade + excluded.quantidade;
end;
$$;

-- ---------- Excluir sabor (só se nunca foi vendido) ----------
-- Antes, o estoque era apagado primeiro e o sabor depois; se o sabor tinha
-- vendas, o segundo passo falhava e o estoque já tinha sumido.
create or replace function public.excluir_sabor(p_sabor_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if exists (select 1 from public.vendas where sabor_id = p_sabor_id) then
    raise exception 'Este sabor já foi vendido e não pode ser apagado (o histórico do caixa depende dele). Zere o estoque dele em vez disso.'
      using errcode = '23503';
  end if;
  delete from public.estoque where sabor_id = p_sabor_id;
  delete from public.sabores where id = p_sabor_id;
end;
$$;

-- ---------- Importar um lote inteiro (tudo ou nada) ----------
-- p_itens: [{ "produto": "Ignite V80", "preco": 95, "sabor": "Grape Ice", "quantidade": 10 }, ...]
-- Produtos e sabores são encontrados pelo nome (sem diferenciar maiúsculas)
-- ou criados. Produto novo precisa de preço maior que zero.
create or replace function public.importar_lote(p_cidade_id bigint, p_itens jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  i          jsonb;
  v_produto  bigint;
  v_sabor    bigint;
  v_preco    numeric;
  v_qtd      integer;
  v_total    integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.cidades where id = p_cidade_id) then
    raise exception 'Cidade não encontrada.' using errcode = '22023';
  end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Nenhum item para importar.' using errcode = '22023';
  end if;

  for i in select * from jsonb_array_elements(p_itens) loop
    v_qtd := (i ->> 'quantidade')::integer;
    if coalesce(trim(i ->> 'produto'), '') = '' or coalesce(trim(i ->> 'sabor'), '') = '' or v_qtd is null or v_qtd <= 0 then
      raise exception 'Linha inválida no lote: %', i using errcode = '22023';
    end if;

    select p.id into v_produto from public.produtos p where lower(p.nome) = lower(trim(i ->> 'produto')) order by p.id limit 1;
    if v_produto is null then
      v_preco := nullif(i ->> 'preco', '')::numeric;
      if v_preco is null or v_preco <= 0 then
        raise exception 'O produto novo "%" precisa de um preço.', trim(i ->> 'produto') using errcode = '22023';
      end if;
      insert into public.produtos (nome, preco, descricao)
      values (trim(i ->> 'produto'), v_preco, 'Importação rápida')
      returning id into v_produto;
    end if;

    select s.id into v_sabor from public.sabores s
      where s.produto_id = v_produto and lower(s.nome) = lower(trim(i ->> 'sabor')) order by s.id limit 1;
    if v_sabor is null then
      insert into public.sabores (produto_id, nome) values (v_produto, trim(i ->> 'sabor')) returning id into v_sabor;
    end if;

    insert into public.estoque as e (cidade_id, produto_id, sabor_id, quantidade)
    values (p_cidade_id, v_produto, v_sabor, v_qtd)
    on conflict (cidade_id, produto_id, sabor_id)
    do update set quantidade = e.quantidade + excluded.quantidade;

    v_total := v_total + v_qtd;
    v_produto := null;
    v_sabor := null;
  end loop;

  return v_total;
end;
$$;

revoke all on function public.ajustar_estoque(bigint, bigint, bigint, integer) from public, anon;
revoke all on function public.excluir_venda(bigint)                          from public, anon;
revoke all on function public.excluir_sabor(bigint)                          from public, anon;
revoke all on function public.importar_lote(bigint, jsonb)                   from public, anon;
grant execute on function public.ajustar_estoque(bigint, bigint, bigint, integer) to authenticated;
grant execute on function public.excluir_venda(bigint)                          to authenticated;
grant execute on function public.excluir_sabor(bigint)                          to authenticated;
grant execute on function public.importar_lote(bigint, jsonb)                   to authenticated;

-- ---------- Vendedor vê as próprias vendas (resumo do dia no PDV) ----------
drop policy if exists vendas_proprias on public.vendas;
create policy vendas_proprias on public.vendas
  for select to authenticated using (vendedor_id = auth.uid());
