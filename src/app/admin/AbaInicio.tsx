"use client";

import { useMemo } from 'react';
import { formatBRL } from '@/lib/format';
import { tipoPagamento } from '@/lib/pdv';
import { Carregando, Icone, Segmentado, Vazio } from '@/components/painel/ui';
import { PERIODOS, agruparPedidos, faturamento, intervalo, type Base, type Indices, type Periodo, type Venda } from './dados';

type Props = {
  base: Base;
  ind: Indices;
  vendas: Venda[] | null;
  periodo: Periodo;
  onPeriodo: (p: Periodo) => void;
  irPara: (aba: 'estoque' | 'vendas') => void;
};

const CORES_PAGAMENTO: Record<string, string> = { Pix: '#06b6d4', 'Cartão': '#8b5cf6', Dinheiro: '#10b981', Dividido: '#f59e0b', Outro: '#a1a1aa' };

function Kpi({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={`min-w-0 rounded-3xl ${destaque ? 'bg-grape p-4 text-white col-span-3 sm:col-span-1' : 'bg-white p-3 ring-1 ring-black/5 sm:p-4'}`}>
      <p className={`truncate text-[11px] font-extrabold uppercase tracking-wider ${destaque ? 'text-white/70' : 'text-zinc-500'}`}>{rotulo}</p>
      <p className={`mt-1 truncate font-extrabold tabular-nums leading-none ${destaque ? 'text-3xl' : 'text-lg sm:text-2xl'}`}>{valor}</p>
    </div>
  );
}

function Ranking({ titulo, linhas }: { titulo: string; linhas: { nome: string; valor: number; detalhe?: string }[] }) {
  const max = Math.max(1, ...linhas.map((l) => l.valor));
  return (
    <section className="rounded-3xl bg-white p-4 ring-1 ring-black/5">
      <h3 className="text-sm font-extrabold uppercase tracking-wider text-zinc-500">{titulo}</h3>
      {linhas.length === 0 ? <p className="mt-3 text-sm text-zinc-400">Sem dados no período.</p> : (
        <ul className="mt-3 space-y-3">
          {linhas.map((l) => (
            <li key={l.nome}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-bold">{l.nome}</span>
                <span className="shrink-0 font-extrabold tabular-nums">{formatBRL(l.valor)}{l.detalhe && <span className="ml-1.5 font-semibold text-zinc-400">{l.detalhe}</span>}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-zinc-100"><div className="h-2 rounded-full bg-grape" style={{ width: `${(l.valor / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AbaInicio({ base, ind, vendas, periodo, onPeriodo, irPara }: Props) {
  const resumo = useMemo(() => {
    if (!vendas) return null;
    const pedidos = agruparPedidos(vendas);
    const total = faturamento(vendas);
    const pods = vendas.reduce((s, v) => s + v.quantidade, 0);

    const somar = (chave: (v: Venda) => string) => {
      const m = new Map<string, { valor: number; un: number }>();
      for (const v of vendas) {
        const k = chave(v); const a = m.get(k) ?? { valor: 0, un: 0 };
        a.valor += v.valor_total * v.quantidade; a.un += v.quantidade; m.set(k, a);
      }
      return [...m.entries()].map(([nome, x]) => ({ nome, valor: x.valor, detalhe: `${x.un} un.` })).sort((a, b) => b.valor - a.valor);
    };

    const pagamentos = new Map<string, number>();
    for (const p of pedidos) {
      const t = tipoPagamento(p.metodo_pagamento);
      pagamentos.set(t, (pagamentos.get(t) ?? 0) + p.total);
    }

    // Barras: por hora (1 dia) ou por dia
    const { inicio, dias } = intervalo(periodo);
    const barras: { rotulo: string; valor: number }[] = [];
    if (dias === 1) {
      for (let h = 0; h < 24; h += 2) barras.push({ rotulo: `${h}h`, valor: 0 });
      for (const v of vendas) barras[Math.floor(new Date(v.created_at).getHours() / 2)].valor += v.valor_total * v.quantidade;
    } else {
      for (let d = 0; d < dias; d++) {
        const dia = new Date(inicio); dia.setDate(dia.getDate() + d);
        barras.push({ rotulo: dia.toLocaleDateString('pt-BR', { day: '2-digit', month: dias > 7 ? '2-digit' : undefined, weekday: dias <= 7 ? 'short' : undefined }).replace('.', ''), valor: 0 });
      }
      for (const v of vendas) {
        const i = Math.floor((new Date(v.created_at).setHours(0, 0, 0, 0) - inicio.getTime()) / 86400000);
        if (barras[i]) barras[i].valor += v.valor_total * v.quantidade;
      }
    }

    return {
      total, pods, pedidos: pedidos.length,
      ticket: pedidos.length ? total / pedidos.length : 0,
      porCidade: somar((v) => ind.cidade.get(v.cidade_id)?.nome ?? '—'),
      porVendedor: somar((v) => v.vendedor_nome || '—'),
      topSabores: somar((v) => `${ind.sabor.get(v.sabor_id)?.nome ?? '?'} · ${ind.produto.get(v.produto_id)?.nome ?? '?'}`).slice(0, 5),
      pagamentos: [...pagamentos.entries()].sort((a, b) => b[1] - a[1]),
      barras,
    };
  }, [vendas, ind, periodo]);

  const estoqueBaixo = useMemo(
    () => base.estoque
      .filter((e) => e.quantidade <= 2 && ind.cidade.get(e.cidade_id)?.ativa)
      .sort((a, b) => a.quantidade - b.quantidade)
      .slice(0, 8),
    [base.estoque, ind]
  );

  const maxBarra = Math.max(1, ...(resumo?.barras.map((b) => b.valor) ?? [1]));

  return (
    <div className="space-y-4">
      <Segmentado rotulo="Período" opcoes={PERIODOS} valor={periodo} onChange={onPeriodo} className="-mx-4 px-4 sm:mx-0 sm:px-0" />

      {!resumo ? <Carregando texto="Somando as vendas..." /> : (
        <>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
            <Kpi destaque rotulo="Faturamento" valor={formatBRL(resumo.total)} />
            <Kpi rotulo="Pedidos" valor={String(resumo.pedidos)} />
            <Kpi rotulo="Pods" valor={String(resumo.pods)} />
            <Kpi rotulo="Ticket médio" valor={formatBRL(resumo.ticket)} />
          </div>

          <section className="rounded-3xl bg-white p-4 ring-1 ring-black/5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-zinc-500">{resumo.barras.length === 12 ? 'Por horário' : 'Por dia'}</h3>
              <button type="button" onClick={() => irPara('vendas')} className="text-sm font-extrabold text-grape">Ver vendas →</button>
            </div>
            <div className="mt-4 flex h-36 items-end gap-1" role="img" aria-label="Faturamento ao longo do período">
              {resumo.barras.map((b, i) => (
                <div key={i} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <div className="relative w-full rounded-t-md bg-grape/80 transition-colors group-hover:bg-tangerine" style={{ height: `${Math.max(b.valor ? 4 : 0, (b.valor / maxBarra) * 100)}%` }}>
                    <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white group-hover:block">{formatBRL(b.valor)}</span>
                  </div>
                  {(resumo.barras.length <= 12 || i % Math.ceil(resumo.barras.length / 8) === 0) && (
                    <span className="text-[10px] font-bold text-zinc-400">{b.rotulo}</span>
                  )}
                </div>
              ))}
            </div>
          </section>

          {resumo.pagamentos.length > 0 && (
            <section className="rounded-3xl bg-white p-4 ring-1 ring-black/5">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-zinc-500">Formas de pagamento</h3>
              <div className="mt-3 flex h-3 overflow-hidden rounded-full">
                {resumo.pagamentos.map(([t, v]) => <div key={t} style={{ width: `${(v / resumo.total) * 100}%`, background: CORES_PAGAMENTO[t] }} />)}
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                {resumo.pagamentos.map(([t, v]) => (
                  <li key={t} className="flex items-center gap-2">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: CORES_PAGAMENTO[t] }} />
                    <span className="font-bold">{t}</span>
                    <span className="ml-auto font-extrabold tabular-nums">{formatBRL(v)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <Ranking titulo="Por cidade" linhas={resumo.porCidade} />
            <Ranking titulo="Por vendedor" linhas={resumo.porVendedor} />
            <Ranking titulo="Sabores mais vendidos" linhas={resumo.topSabores} />
          </div>
        </>
      )}

      <section className="rounded-3xl bg-white p-4 ring-1 ring-black/5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-zinc-500">
            <Icone nome="alerta" className="w-4 h-4 text-tangerine" /> Acabando
          </h3>
          <button type="button" onClick={() => irPara('estoque')} className="text-sm font-extrabold text-grape">Repor →</button>
        </div>
        {estoqueBaixo.length === 0 ? (
          <div className="mt-3"><Vazio titulo="Estoque em dia" texto="Nenhum sabor com 2 unidades ou menos." /></div>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100">
            {estoqueBaixo.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-2.5">
                <span className={`grid w-9 h-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold ${e.quantidade === 0 ? 'bg-red-50 text-red-600' : 'bg-tangerine-soft text-orange-700'}`}>{e.quantidade}</span>
                <div className="min-w-0">
                  <p className="truncate font-bold leading-tight">{ind.sabor.get(e.sabor_id)?.nome}</p>
                  <p className="truncate text-xs text-zinc-500">{ind.produto.get(e.produto_id)?.nome} · {ind.cidade.get(e.cidade_id)?.nome}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
