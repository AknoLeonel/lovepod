"use client";

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, use } from 'react';
import { supabase } from '@/lib/supabase';
import { sair } from '@/lib/auth';
import { carregarCatalogoDaCidade, type ProdutoCatalogo, type SaborEmEstoque } from '@/lib/catalogo';
import { formatBRL, parsePreco } from '@/lib/format';
import { useSessaoVendedor } from '@/lib/useSessaoVendedor';
import { CHAVE_ULTIMA_CIDADE, COR_PAGAMENTO, FORMAS_PAGAMENTO, tipoPagamento, type FormaPagamento } from '@/lib/pdv';
import { Botao, Carregando, Folha, Icone, Stepper, Vazio, mensagemErro, quando, usePainel, type NomeIcone } from '@/components/painel/ui';

type ItemCarrinho = { produto: ProdutoCatalogo; sabor: SaborEmEstoque; quantidade: number };
type Pagamento = FormaPagamento | 'Dividido';
type VendaHoje = { id: number; quantidade: number; valor_total: number; created_at: string; metodo_pagamento: string; produto: { nome: string } | null; sabor: { nome: string } | null };
type Resultado = { total: number; unidades: number; pagamento: string; troco: number | null };

const ICONE_PAGAMENTO: Record<Pagamento, NomeIcone> = { Pix: 'pix', 'Cartão': 'cartao', Dinheiro: 'dinheiro', Dividido: 'dividir' };
const DESCONTOS_RAPIDOS = [5, 10, 20];

function inicioDeHoje() {
  const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString();
}

export default function VendedorPDV({ params }: { params: Promise<{ cidadeId: string }> }) {
  const { cidadeId } = use(params);
  const perfil = useSessaoVendedor();
  const { avisar } = usePainel();

  const [cidade, setCidade] = useState<{ nome: string } | null>(null);
  const [produtos, setProdutos] = useState<ProdutoCatalogo[]>([]);
  const [status, setStatus] = useState<'carregando' | 'erro' | 'pronto'>('carregando');
  const [busca, setBusca] = useState('');

  const [carrinho, setCarrinho] = useState<Record<number, ItemCarrinho>>({});
  const [checkoutAberto, setCheckoutAberto] = useState(false);
  const [pagamento, setPagamento] = useState<Pagamento>('Pix');
  const [descontoTexto, setDescontoTexto] = useState('');
  const [recebidoTexto, setRecebidoTexto] = useState('');
  const [dividido, setDividido] = useState<{ metodo1: FormaPagamento; valor1: string; metodo2: FormaPagamento }>({ metodo1: 'Pix', valor1: '', metodo2: 'Dinheiro' });
  const [processando, setProcessando] = useState(false);
  const [erroVenda, setErroVenda] = useState('');
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const [vendasHoje, setVendasHoje] = useState<VendaHoje[] | null>(null);
  const [hojeAberto, setHojeAberto] = useState(false);

  // ---------- Carga ----------
  const carregarCatalogo = useCallback(async () => {
    try {
      const cat = await carregarCatalogoDaCidade(cidadeId);
      setCidade(cat.cidade);
      setProdutos(cat.produtos);
      setStatus('pronto');
      // O carrinho acompanha o estoque e o preço atuais (some o que acabou, limita ao disponível)
      setCarrinho((atual) => {
        const novo: Record<number, ItemCarrinho> = {};
        for (const item of Object.values(atual)) {
          const produto = cat.produtos.find((p) => p.id === item.produto.id);
          const sabor = produto?.sabores.find((s) => s.estoqueId === item.sabor.estoqueId);
          if (produto && sabor) novo[sabor.estoqueId] = { produto, sabor, quantidade: Math.min(item.quantidade, sabor.quantidade) };
        }
        return novo;
      });
      if (cat.cidade) { try { localStorage.setItem(CHAVE_ULTIMA_CIDADE, cidadeId); } catch {} }
    } catch {
      setStatus((s) => (s === 'pronto' ? s : 'erro'));
    }
  }, [cidadeId]);

  const carregarVendasHoje = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { data, error } = await supabase
      .from('vendas')
      .select('id, quantidade, valor_total, created_at, metodo_pagamento, produto:produtos(nome), sabor:sabores(nome)')
      .eq('vendedor_id', session.user.id)
      .gte('created_at', inicioDeHoje())
      .order('created_at', { ascending: false });
    if (!error) setVendasHoje((data ?? []) as unknown as VendaHoje[]);
  }, []);

  useEffect(() => {
    if (!perfil) return;
    carregarCatalogo();
    carregarVendasHoje();
  }, [perfil, carregarCatalogo, carregarVendasHoje]);

  // ---------- Carrinho ----------
  const itens = Object.values(carrinho);
  const unidades = itens.reduce((s, i) => s + i.quantidade, 0);
  const subtotal = itens.reduce((s, i) => s + i.produto.preco * i.quantidade, 0);

  function adicionar(produto: ProdutoCatalogo, sabor: SaborEmEstoque) {
    if ((carrinho[sabor.estoqueId]?.quantidade ?? 0) >= sabor.quantidade) return avisar(`Só tem ${sabor.quantidade} de ${sabor.nome}.`, 'info');
    // Atualização funcional: toques rápidos seguidos somam certo
    setCarrinho((c) => {
      const atual = c[sabor.estoqueId]?.quantidade ?? 0;
      if (atual >= sabor.quantidade) return c;
      return { ...c, [sabor.estoqueId]: { produto, sabor, quantidade: atual + 1 } };
    });
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(10);
  }

  function alterar(estoqueId: number, quantidade: number) {
    setCarrinho((c) => {
      const { [estoqueId]: item, ...resto } = c;
      if (!item || quantidade <= 0) return resto;
      return { ...c, [estoqueId]: { ...item, quantidade: Math.min(quantidade, item.sabor.quantidade) } };
    });
  }

  // ---------- Valores do checkout ----------
  const desconto = descontoTexto.trim() ? parsePreco(descontoTexto) : 0;
  const descontoInvalido = desconto === null || desconto > subtotal;
  const total = Math.max(0, subtotal - (descontoInvalido ? 0 : desconto ?? 0));
  const recebido = recebidoTexto.trim() ? parsePreco(recebidoTexto) : null;
  const troco = pagamento === 'Dinheiro' && recebido !== null ? recebido - total : null;
  const valor1 = parsePreco(dividido.valor1) ?? 0;
  const divididoInvalido = pagamento === 'Dividido' && (valor1 <= 0 || valor1 >= total);

  function textoPagamento() {
    let t: string = pagamento;
    if (pagamento === 'Dividido') {
      t = `Div: ${dividido.metodo1} (${formatBRL(valor1)}) + ${dividido.metodo2} (${formatBRL(total - valor1)})`;
    }
    if (!descontoInvalido && (desconto ?? 0) > 0) t += ` | Desc: ${formatBRL(desconto)}`;
    return t;
  }

  async function confirmar() {
    if (itens.length === 0 || processando) return;
    setErroVenda('');
    if (descontoInvalido) return setErroVenda(`O desconto precisa ficar entre R$ 0,00 e ${formatBRL(subtotal)}.`);
    if (divididoInvalido) return setErroVenda(`No pagamento dividido, a 1ª parte precisa ser maior que zero e menor que ${formatBRL(total)}.`);
    if (troco !== null && troco < 0) return setErroVenda(`O valor recebido é menor que o total (${formatBRL(total)}).`);

    setProcessando(true);
    const metodo = textoPagamento();
    const { data, error } = await supabase.rpc('registrar_venda', {
      p_cidade_id: Number(cidadeId),
      p_itens: itens.map((i) => ({ estoque_id: i.sabor.estoqueId, quantidade: i.quantidade })),
      p_desconto: descontoInvalido ? 0 : desconto ?? 0,
      p_metodo_pagamento: metodo,
    });
    setProcessando(false);

    if (error) {
      if (error.hint === 'estoque_insuficiente') {
        setErroVenda(`${error.message}. O estoque mudou agora há pouco: o carrinho foi ajustado, confira e tente de novo.`);
      } else {
        setErroVenda('A venda não foi registrada. ' + mensagemErro(error));
      }
      await carregarCatalogo();
      return;
    }

    // O banco calcula o valor final: mostra o que foi realmente gravado
    const gravadas = (data ?? []) as { valor_total: number; quantidade: number }[];
    const totalGravado = gravadas.reduce((s, v) => s + Number(v.valor_total) * v.quantidade, 0);
    setResultado({
      total: gravadas.length ? totalGravado : total,
      unidades,
      pagamento: metodo,
      troco: troco !== null && troco > 0 ? recebido! - (gravadas.length ? totalGravado : total) : null,
    });
    setCarrinho({});
    setDescontoTexto('');
    setRecebidoTexto('');
    setPagamento('Pix');
    setDividido({ metodo1: 'Pix', valor1: '', metodo2: 'Dinheiro' });
    carregarCatalogo();
    carregarVendasHoje();
  }

  function novaVenda() {
    setResultado(null);
    setCheckoutAberto(false);
  }

  // ---------- Busca ----------
  const termo = busca.trim().toLowerCase();
  const produtosVisiveis = useMemo(() => {
    if (!termo) return produtos;
    return produtos
      .map((p) => (p.nome.toLowerCase().includes(termo) ? p : { ...p, sabores: p.sabores.filter((s) => s.nome.toLowerCase().includes(termo)) }))
      .filter((p) => p.sabores.length > 0);
  }, [produtos, termo]);

  const totalHoje = (vendasHoje ?? []).reduce((s, v) => s + Number(v.valor_total) * v.quantidade, 0);

  // ---------- Telas de estado ----------
  if (!perfil || status === 'carregando') {
    return <main className="min-h-dvh bg-cream font-vitrine"><Carregando texto="Abrindo o caixa..." /></main>;
  }
  if (status === 'erro') {
    return (
      <main className="min-h-dvh bg-cream font-vitrine flex items-center justify-center p-6">
        <div className="max-w-sm w-full space-y-4">
          <Vazio titulo="Não foi possível carregar o estoque." texto="Confira a internet e tente de novo." />
          <Botao className="w-full" onClick={() => { setStatus('carregando'); carregarCatalogo(); }}>Tentar novamente</Botao>
        </div>
      </main>
    );
  }
  if (!cidade) {
    return (
      <main className="min-h-dvh bg-cream font-vitrine flex items-center justify-center p-6">
        <div className="max-w-sm w-full space-y-4">
          <Vazio titulo="Esta cidade não está disponível para vendas." />
          <Link href="/vendedor/cidades" className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-grape px-4 text-sm font-extrabold text-white hover:bg-grape-dark">Escolher outra cidade</Link>
        </div>
      </main>
    );
  }

  return (
    <main className={`min-h-dvh bg-cream font-vitrine text-ink ${unidades > 0 ? 'pb-32' : 'pb-10'}`}>
      {/* Topo */}
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-2.5 sm:px-6">
          <Link href="/vendedor/cidades" className="flex min-w-0 items-center gap-2 rounded-2xl px-2 py-1.5 hover:bg-zinc-100" aria-label={`Cidade: ${cidade.nome}. Trocar cidade`}>
            <span className="relative w-9 h-9 shrink-0"><Image src="/logolove.png" alt="" fill sizes="36px" className="object-contain" /></span>
            <span className="min-w-0 text-left">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 leading-none">Vendendo em</span>
              <span className="flex items-center gap-1 truncate font-extrabold leading-tight">{cidade.nome} <Icone nome="seta" className="w-3.5 h-3.5 rotate-90 text-zinc-400" /></span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setHojeAberto(true)}
            className="ml-auto flex items-center gap-2 rounded-2xl bg-grape-soft px-3 py-2 text-left hover:bg-grape/15"
          >
            <Icone nome="grafico" className="w-5 h-5 text-grape" />
            <span>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-grape/70 leading-none">Hoje</span>
              <span className="block text-sm font-extrabold leading-tight tabular-nums">{vendasHoje ? formatBRL(totalHoje) : '—'}</span>
            </span>
          </button>
        </div>
        <div className="mx-auto max-w-5xl px-3 pb-2.5 sm:px-6">
          <label className="relative block">
            <span className="sr-only">Buscar produto ou sabor</span>
            <Icone nome="busca" className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar produto ou sabor"
              className="w-full min-h-11 rounded-2xl bg-zinc-100 pl-11 pr-4 text-base outline-none focus:bg-white focus:ring-2 focus:ring-grape"
            />
          </label>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-3 pt-4 sm:px-6">
        {produtos.length === 0 ? (
          <Vazio titulo="Estoque zerado" texto={`Nenhum pod disponível em ${cidade.nome}.`} />
        ) : produtosVisiveis.length === 0 ? (
          <Vazio titulo="Nada encontrado" texto={`Nenhum produto ou sabor com "${busca}".`} acao={<Botao variante="claro" onClick={() => setBusca('')}>Limpar busca</Botao>} />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {produtosVisiveis.map((produto) => (
              <section key={produto.id} aria-labelledby={`p-${produto.id}`} className="rounded-3xl bg-white p-3 ring-1 ring-black/5 sm:p-4">
                <div className="flex items-center gap-3">
                  <div className="relative grid w-14 h-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-grape-soft">
                    {produto.imagem_url
                      // eslint-disable-next-line @next/next/no-img-element -- URL cadastrada pelo admin, de qualquer domínio
                      ? <img src={produto.imagem_url} alt="" className="h-full w-full object-contain p-1" />
                      : <span className="font-display text-xs text-grape">POD</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 id={`p-${produto.id}`} className="truncate text-lg font-extrabold leading-tight">{produto.nome}</h2>
                    <p className="text-sm text-zinc-500">{produto.sabores.reduce((s, x) => s + x.quantidade, 0)} un. em estoque</p>
                  </div>
                  <p className="shrink-0 text-lg font-extrabold tabular-nums">{formatBRL(produto.preco)}</p>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                  {produto.sabores.map((sabor) => {
                    const noCarrinho = carrinho[sabor.estoqueId]?.quantidade ?? 0;
                    const restante = sabor.quantidade - noCarrinho;
                    const esgotou = restante <= 0;
                    return (
                      <button
                        key={sabor.estoqueId}
                        type="button"
                        onClick={() => adicionar(produto, sabor)}
                        disabled={esgotou}
                        aria-label={`Adicionar ${sabor.nome}. ${restante} disponíveis${noCarrinho ? `, ${noCarrinho} no carrinho` : ''}`}
                        className={`relative flex min-h-16 flex-col items-start justify-center rounded-2xl px-3 py-2 text-left transition-all active:scale-95 ${
                          noCarrinho > 0
                            ? 'bg-grape text-white shadow-[0_8px_20px_-10px_rgba(109,40,217,0.9)]'
                            : 'bg-zinc-50 ring-1 ring-zinc-200 hover:ring-grape/40'
                        } ${esgotou ? 'opacity-60' : ''}`}
                      >
                        <span className="line-clamp-2 text-sm font-extrabold leading-tight">{sabor.nome}</span>
                        <span className={`mt-0.5 text-xs font-bold ${noCarrinho > 0 ? 'text-white/75' : restante <= 2 ? 'text-orange-600' : 'text-zinc-500'}`}>
                          {esgotou ? 'tudo no carrinho' : `${restante} disp.`}
                        </span>
                        {noCarrinho > 0 && (
                          <span key={noCarrinho} className="absolute -right-1.5 -top-1.5 grid min-w-6 h-6 place-items-center rounded-full bg-tangerine px-1.5 text-xs font-extrabold text-white ring-2 ring-white animate-pop">
                            {noCarrinho}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Barra do carrinho */}
      {unidades > 0 && !checkoutAberto && (
        <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => { setErroVenda(''); setCheckoutAberto(true); }}
            className="mx-auto flex w-full max-w-xl items-center gap-3 rounded-[1.4rem] bg-ink p-2 pr-3 text-white shadow-[0_20px_50px_-10px_rgba(28,20,39,0.6)] active:scale-[0.98] transition-transform animate-fade-in-up"
          >
            <span className="relative grid w-12 h-12 place-items-center rounded-2xl bg-white/10">
              <Icone nome="recibo" />
              <span key={unidades} className="absolute -right-1.5 -top-1.5 grid min-w-6 h-6 place-items-center rounded-full bg-tangerine px-1 text-xs font-extrabold animate-pop">{unidades}</span>
            </span>
            <span className="flex-1 text-left">
              <span className="block text-xs font-bold uppercase tracking-wider text-white/60">{unidades} {unidades === 1 ? 'item' : 'itens'}</span>
              <span className="block text-lg font-extrabold tabular-nums">{formatBRL(subtotal)}</span>
            </span>
            <span className="flex min-h-12 items-center gap-1.5 rounded-2xl bg-emerald-500 px-4 font-extrabold">Cobrar <Icone nome="seta" className="w-4 h-4" /></span>
          </button>
        </div>
      )}

      {/* Checkout */}
      <Folha
        aberta={checkoutAberto}
        onFechar={() => (resultado ? novaVenda() : setCheckoutAberto(false))}
        titulo={resultado ? 'Venda registrada' : 'Cobrar'}
        subtitulo={resultado ? undefined : `${unidades} ${unidades === 1 ? 'item' : 'itens'} · ${cidade.nome}`}
        rodape={
          resultado ? (
            <Botao tamanho="lg" className="w-full" onClick={novaVenda}>Nova venda</Botao>
          ) : (
            <Botao variante="sucesso" tamanho="lg" className="w-full" carregando={processando} disabled={itens.length === 0} onClick={confirmar}>
              <Icone nome="check" /> Confirmar {formatBRL(total)}
            </Botao>
          )
        }
      >
        {resultado ? (
          <div className="flex flex-col items-center py-4 text-center">
            <span className="grid w-20 h-20 place-items-center rounded-full bg-emerald-100 text-emerald-600 animate-pop"><Icone nome="check" className="w-10 h-10" /></span>
            <p className="mt-4 text-4xl font-extrabold tabular-nums">{formatBRL(resultado.total)}</p>
            <p className="mt-1 text-sm text-zinc-500">{resultado.unidades} {resultado.unidades === 1 ? 'unidade' : 'unidades'} · {resultado.pagamento}</p>
            {resultado.troco !== null && (
              <p className="mt-4 rounded-2xl bg-amber-50 px-5 py-3 text-lg font-extrabold text-amber-800">Troco: {formatBRL(resultado.troco)}</p>
            )}
            <p className="mt-4 text-sm text-zinc-500">Estoque e caixa atualizados.</p>
          </div>
        ) : itens.length === 0 ? (
          <Vazio titulo="Carrinho vazio" texto="Toque nos sabores para adicionar." />
        ) : (
          <div className="space-y-5">
            <ul className="divide-y divide-zinc-100">
              {itens.map((i) => (
                <li key={i.sabor.estoqueId} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold leading-tight">{i.sabor.nome}</p>
                    <p className="text-sm text-zinc-500 leading-tight">{i.produto.nome} · {formatBRL(i.produto.preco * i.quantidade)}</p>
                  </div>
                  <Stepper
                    rotulo={`Quantidade de ${i.sabor.nome}`}
                    valor={i.quantidade}
                    onMenos={() => alterar(i.sabor.estoqueId, i.quantidade - 1)}
                    onMais={() => alterar(i.sabor.estoqueId, i.quantidade + 1)}
                    desativarMais={i.quantidade >= i.sabor.quantidade}
                    tamanho="sm"
                  />
                </li>
              ))}
            </ul>

            {/* Desconto */}
            <div className="rounded-3xl bg-zinc-50 p-4 space-y-3">
              <div className="flex items-center justify-between text-sm"><span className="text-zinc-500">Subtotal</span><span className="font-bold tabular-nums">{formatBRL(subtotal)}</span></div>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="desconto" className="mr-auto text-sm font-bold">Desconto</label>
                <div className="flex items-center gap-1.5">
                  {DESCONTOS_RAPIDOS.filter((d) => d < subtotal).map((d) => (
                    <button key={d} type="button" onClick={() => setDescontoTexto(descontoTexto === String(d) ? '' : String(d))} className={`min-h-9 whitespace-nowrap rounded-full px-2.5 text-xs font-extrabold ${descontoTexto === String(d) ? 'bg-ink text-white' : 'bg-white ring-1 ring-zinc-200'}`}>
                      −{d}
                    </button>
                  ))}
                  <input id="desconto" inputMode="decimal" placeholder="0,00" value={descontoTexto} onChange={(e) => setDescontoTexto(e.target.value)} aria-invalid={descontoInvalido} className="w-20 min-h-9 rounded-xl border-2 border-zinc-200 bg-white px-2 text-right text-sm font-bold outline-none focus:border-grape aria-[invalid=true]:border-red-500" />
                </div>
              </div>
              <div className="flex items-end justify-between border-t border-zinc-200 pt-3">
                <span className="text-sm font-extrabold uppercase tracking-wider text-zinc-500">Total</span>
                <span className="text-3xl font-extrabold tabular-nums">{formatBRL(total)}</span>
              </div>
            </div>

            {/* Pagamento */}
            <fieldset>
              <legend className="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-500">Forma de pagamento</legend>
              <div className="grid grid-cols-4 gap-2">
                {([...FORMAS_PAGAMENTO, 'Dividido'] as Pagamento[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={pagamento === f}
                    onClick={() => setPagamento(f)}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-extrabold transition-all ${
                      pagamento === f ? 'bg-grape text-white shadow-[0_8px_20px_-10px_rgba(109,40,217,0.9)]' : 'bg-zinc-50 ring-1 ring-zinc-200 text-zinc-600'
                    }`}
                  >
                    <Icone nome={ICONE_PAGAMENTO[f]} className="w-6 h-6" />
                    {f}
                  </button>
                ))}
              </div>

              {pagamento === 'Dinheiro' && (
                <div className="mt-3 flex items-center gap-3 rounded-2xl bg-emerald-50 p-3">
                  <label htmlFor="recebido" className="flex-1 text-sm font-bold text-emerald-900">Recebido (para calcular o troco)</label>
                  <input id="recebido" inputMode="decimal" placeholder="0,00" value={recebidoTexto} onChange={(e) => setRecebidoTexto(e.target.value)} className="w-28 min-h-11 rounded-xl border-2 border-emerald-200 bg-white px-3 text-right font-bold outline-none focus:border-emerald-500" />
                </div>
              )}
              {pagamento === 'Dinheiro' && troco !== null && (
                <p className={`mt-2 text-right text-lg font-extrabold ${troco < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                  {troco < 0 ? `Faltam ${formatBRL(-troco)}` : `Troco: ${formatBRL(troco)}`}
                </p>
              )}

              {pagamento === 'Dividido' && (
                <div className="mt-3 space-y-2 rounded-2xl bg-amber-50 p-3">
                  <div className="flex items-center gap-2">
                    <select aria-label="Forma da 1ª parte" value={dividido.metodo1} onChange={(e) => setDividido({ ...dividido, metodo1: e.target.value as FormaPagamento })} className="min-h-11 flex-1 rounded-xl border-2 border-amber-200 bg-white px-3 font-bold outline-none">
                      {FORMAS_PAGAMENTO.map((f) => <option key={f}>{f}</option>)}
                    </select>
                    <input aria-label="Valor da 1ª parte" inputMode="decimal" placeholder="0,00" value={dividido.valor1} onChange={(e) => setDividido({ ...dividido, valor1: e.target.value })} aria-invalid={divididoInvalido && !!dividido.valor1} className="w-28 min-h-11 rounded-xl border-2 border-amber-200 bg-white px-3 text-right font-bold outline-none focus:border-amber-500 aria-[invalid=true]:border-red-500" />
                  </div>
                  <div className="flex items-center gap-2">
                    <select aria-label="Forma da 2ª parte" value={dividido.metodo2} onChange={(e) => setDividido({ ...dividido, metodo2: e.target.value as FormaPagamento })} className="min-h-11 flex-1 rounded-xl border-2 border-amber-200 bg-white px-3 font-bold outline-none">
                      {FORMAS_PAGAMENTO.map((f) => <option key={f}>{f}</option>)}
                    </select>
                    <span className="w-28 text-right font-extrabold tabular-nums text-amber-900">{formatBRL(Math.max(0, total - valor1))}</span>
                  </div>
                </div>
              )}
            </fieldset>

            {erroVenda && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{erroVenda}</p>}
          </div>
        )}
      </Folha>

      {/* Minhas vendas de hoje */}
      <Folha
        aberta={hojeAberto}
        onFechar={() => setHojeAberto(false)}
        titulo="Suas vendas de hoje"
        subtitulo={perfil.nome}
        rodape={
          <Botao variante="claro" className="w-full" onClick={async () => { await sair(); }}>
            <Icone nome="sair" className="w-4 h-4" /> Sair da conta
          </Botao>
        }
      >
        {vendasHoje === null ? (
          <p className="py-6 text-center text-sm text-zinc-500">O resumo do dia fica disponível depois da atualização 004 do banco.</p>
        ) : vendasHoje.length === 0 ? (
          <Vazio titulo="Nenhuma venda ainda hoje." texto="Bora vender!" />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-grape p-4 text-white"><p className="text-xs font-bold uppercase tracking-wider text-white/70">Total</p><p className="text-2xl font-extrabold tabular-nums">{formatBRL(totalHoje)}</p></div>
              <div className="rounded-2xl bg-zinc-100 p-4"><p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Pods</p><p className="text-2xl font-extrabold tabular-nums">{vendasHoje.reduce((s, v) => s + v.quantidade, 0)}</p></div>
            </div>
            <ul className="divide-y divide-zinc-100">
              {vendasHoje.map((v) => (
                <li key={v.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold leading-tight">{v.quantidade}× {v.sabor?.nome} <span className="font-normal text-zinc-500">· {v.produto?.nome}</span></p>
                    <p className="text-xs text-zinc-500">{quando(v.created_at)} · <span className={`rounded-md px-1.5 py-px ring-1 ${COR_PAGAMENTO[tipoPagamento(v.metodo_pagamento)]}`}>{tipoPagamento(v.metodo_pagamento)}</span></p>
                  </div>
                  <p className="shrink-0 font-extrabold tabular-nums">{formatBRL(Number(v.valor_total) * v.quantidade)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Folha>
    </main>
  );
}
