"use client";

import { useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatBRL } from '@/lib/format';
import { COR_PAGAMENTO, FORMAS_PAGAMENTO, tipoPagamento } from '@/lib/pdv';
import { Botao, Carregando, Folha, Icone, Segmentado, Vazio, mensagemErro, usePainel } from '@/components/painel/ui';
import { PERIODOS, agruparPedidos, faturamento, type Indices, type Pedido, type Periodo, type Venda } from './dados';

type Props = {
  ind: Indices;
  vendas: Venda[] | null;
  periodo: Periodo;
  onPeriodo: (p: Periodo) => void;
  onMudou: () => void;
};

const classeSelect = 'min-h-10 rounded-full bg-white px-4 text-sm font-bold ring-1 ring-zinc-200 outline-none focus:ring-2 focus:ring-grape';

function rotuloDia(iso: string) {
  const d = new Date(iso); d.setHours(0, 0, 0, 0);
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const diff = Math.round((hoje.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
}

export function AbaVendas({ ind, vendas, periodo, onPeriodo, onMudou }: Props) {
  const { avisar, confirmar } = usePainel();
  const [cidade, setCidade] = useState('');
  const [vendedor, setVendedor] = useState('');
  const [pagamento, setPagamento] = useState('');
  const [aberto, setAberto] = useState<Pedido | null>(null);
  const [novoMetodo, setNovoMetodo] = useState('');
  const [salvando, setSalvando] = useState(false);

  const vendedores = useMemo(() => [...new Set((vendas ?? []).map((v) => v.vendedor_nome))].sort(), [vendas]);
  const cidades = useMemo(() => [...new Set((vendas ?? []).map((v) => v.cidade_id))].map((id) => ind.cidade.get(id)).filter(Boolean), [vendas, ind]);

  const filtradas = useMemo(() => (vendas ?? []).filter((v) =>
    (!cidade || String(v.cidade_id) === cidade) &&
    (!vendedor || v.vendedor_nome === vendedor) &&
    (!pagamento || tipoPagamento(v.metodo_pagamento) === pagamento)
  ), [vendas, cidade, vendedor, pagamento]);

  const pedidos = useMemo(() => agruparPedidos(filtradas), [filtradas]);
  const porDia = useMemo(() => {
    const grupos: { dia: string; pedidos: Pedido[]; total: number }[] = [];
    for (const p of pedidos) {
      const dia = rotuloDia(p.created_at);
      let g = grupos[grupos.length - 1];
      if (!g || g.dia !== dia) { g = { dia, pedidos: [], total: 0 }; grupos.push(g); }
      g.pedidos.push(p); g.total += p.total;
    }
    return grupos;
  }, [pedidos]);

  function abrir(p: Pedido) {
    setAberto(p);
    setNovoMetodo(p.metodo_pagamento);
  }

  async function salvarPagamento() {
    if (!aberto) return;
    setSalvando(true);
    const { error } = await supabase.from('vendas').update({ metodo_pagamento: novoMetodo }).in('id', aberto.itens.map((i) => i.id));
    setSalvando(false);
    if (error) return avisar('Não foi possível alterar: ' + mensagemErro(error), 'erro');
    avisar('Forma de pagamento atualizada.');
    setAberto(null);
    onMudou();
  }

  async function excluir(itens: Venda[]) {
    const un = itens.reduce((s, i) => s + i.quantidade, 0);
    const ok = await confirmar({
      titulo: itens.length > 1 ? 'Excluir o pedido inteiro?' : 'Excluir este item?',
      texto: <>A venda sai do caixa e <b>{un} {un === 1 ? 'unidade volta' : 'unidades voltam'}</b> para o estoque. Use isso para vendas registradas por engano.</>,
      acao: 'Excluir e devolver',
      perigo: true,
    });
    if (!ok) return;
    setSalvando(true);
    let falhas = 0;
    for (const i of itens) {
      const { error } = await supabase.rpc('excluir_venda', { p_venda_id: i.id });
      if (error) { falhas++; avisar(mensagemErro(error), 'erro'); break; }
    }
    setSalvando(false);
    if (!falhas) avisar(itens.length > 1 ? 'Pedido excluído e estoque devolvido.' : 'Item excluído e estoque devolvido.');
    setAberto(null);
    onMudou();
  }

  return (
    <div className="space-y-4">
      <Segmentado rotulo="Período" opcoes={PERIODOS} valor={periodo} onChange={onPeriodo} className="-mx-4 px-4 sm:mx-0 sm:px-0" />

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <select aria-label="Filtrar por cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} className={`${classeSelect} ${cidade ? '!bg-ink text-white' : ''}`}>
          <option value="">Todas as cidades</option>
          {cidades.map((c) => <option key={c!.id} value={c!.id}>{c!.nome}</option>)}
        </select>
        <select aria-label="Filtrar por vendedor" value={vendedor} onChange={(e) => setVendedor(e.target.value)} className={`${classeSelect} ${vendedor ? '!bg-ink text-white' : ''}`}>
          <option value="">Todos os vendedores</option>
          {vendedores.map((v) => <option key={v}>{v}</option>)}
        </select>
        <select aria-label="Filtrar por pagamento" value={pagamento} onChange={(e) => setPagamento(e.target.value)} className={`${classeSelect} ${pagamento ? '!bg-ink text-white' : ''}`}>
          <option value="">Todo pagamento</option>
          {['Pix', 'Cartão', 'Dinheiro', 'Dividido'].map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>

      {!vendas ? <Carregando texto="Buscando vendas..." /> : (
        <>
          <div className="flex items-end justify-between rounded-3xl bg-grape p-4 text-white">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/70">{pedidos.length} {pedidos.length === 1 ? 'pedido' : 'pedidos'} · {filtradas.reduce((s, v) => s + v.quantidade, 0)} pods</p>
              <p className="text-3xl font-extrabold tabular-nums">{formatBRL(faturamento(filtradas))}</p>
            </div>
            {(cidade || vendedor || pagamento) && (
              <button type="button" onClick={() => { setCidade(''); setVendedor(''); setPagamento(''); }} className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-extrabold hover:bg-white/25">Limpar filtros</button>
            )}
          </div>

          {pedidos.length === 0 ? <Vazio titulo="Nenhuma venda" texto="Nada encontrado para este período e filtros." /> : (
            porDia.map((g) => (
              <section key={g.dia}>
                <div className="sticky top-16 z-10 -mx-4 flex items-baseline justify-between bg-cream/95 px-4 py-2 backdrop-blur sm:mx-0 sm:px-1">
                  <h3 className="text-sm font-extrabold capitalize">{g.dia}</h3>
                  <span className="text-sm font-extrabold tabular-nums text-zinc-500">{formatBRL(g.total)}</span>
                </div>
                <ul className="space-y-2">
                  {g.pedidos.map((p) => {
                    const t = tipoPagamento(p.metodo_pagamento);
                    return (
                      <li key={p.chave}>
                        <button type="button" onClick={() => abrir(p)} className="w-full rounded-3xl bg-white p-4 text-left ring-1 ring-black/5 hover:ring-grape/30 active:scale-[0.99] transition">
                          <div className="flex items-start gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-zinc-500">
                                {new Date(p.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · {p.vendedor_nome} · {ind.cidade.get(p.cidade_id)?.nome}
                              </p>
                              <ul className="mt-1 space-y-0.5">
                                {p.itens.map((i) => (
                                  <li key={i.id} className="truncate text-sm font-bold">
                                    {i.quantidade}× {ind.sabor.get(i.sabor_id)?.nome} <span className="font-normal text-zinc-500">· {ind.produto.get(i.produto_id)?.nome}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-lg font-extrabold tabular-nums">{formatBRL(p.total)}</p>
                              <span className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-[11px] font-extrabold ring-1 ${COR_PAGAMENTO[t]}`}>{t}</span>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </>
      )}

      <Folha
        aberta={!!aberto}
        onFechar={() => setAberto(null)}
        titulo={aberto ? formatBRL(aberto.total) : ''}
        subtitulo={aberto && <>{new Date(aberto.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {aberto.vendedor_nome} · {ind.cidade.get(aberto.cidade_id)?.nome}</>}
        rodape={aberto && (
          <Botao variante="perigo" className="w-full" carregando={salvando} onClick={() => excluir(aberto.itens)}>
            <Icone nome="lixo" className="w-4 h-4" /> {aberto.itens.length > 1 ? 'Excluir pedido inteiro' : 'Excluir venda'} (devolve ao estoque)
          </Botao>
        )}
      >
        {aberto && (
          <div className="space-y-5">
            <ul className="divide-y divide-zinc-100 rounded-2xl bg-zinc-50 px-4">
              {aberto.itens.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold leading-tight">{i.quantidade}× {ind.sabor.get(i.sabor_id)?.nome}</p>
                    <p className="text-sm text-zinc-500">{ind.produto.get(i.produto_id)?.nome} · {formatBRL(i.valor_total)} cada</p>
                  </div>
                  <p className="font-extrabold tabular-nums">{formatBRL(i.valor_total * i.quantidade)}</p>
                  {aberto.itens.length > 1 && (
                    <button type="button" onClick={() => excluir([i])} aria-label={`Excluir ${i.quantidade}× ${ind.sabor.get(i.sabor_id)?.nome}`} className="grid w-9 h-9 place-items-center rounded-full text-zinc-400 hover:bg-red-50 hover:text-red-600">
                      <Icone nome="lixo" className="w-4 h-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>

            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">Forma de pagamento</p>
              {!FORMAS_PAGAMENTO.includes(aberto.metodo_pagamento as never) && (
                <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-sm"><span className="text-zinc-500">Registrado:</span> <b>{aberto.metodo_pagamento}</b></p>
              )}
              <div className="grid grid-cols-3 gap-2">
                {FORMAS_PAGAMENTO.map((f) => (
                  <button key={f} type="button" aria-pressed={novoMetodo === f} onClick={() => setNovoMetodo(f)} className={`min-h-12 rounded-2xl text-sm font-extrabold ${novoMetodo === f ? 'bg-grape text-white' : 'bg-zinc-50 ring-1 ring-zinc-200'}`}>{f}</button>
                ))}
              </div>
              {novoMetodo !== aberto.metodo_pagamento && (
                <Botao className="w-full" carregando={salvando} onClick={salvarPagamento}>Salvar como {novoMetodo}</Botao>
              )}
            </div>
          </div>
        )}
      </Folha>
    </div>
  );
}
