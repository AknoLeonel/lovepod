"use client";

import { useEffect, useState } from 'react';
import type { ProdutoCatalogo, SaborEmEstoque } from '@/lib/catalogo';
import { Blob, IconeSacola, Preco } from '@/components/vitrine/ui';

// Cada card ganha uma cor de "palco", alternando como nas artes da marca
const TONS = [
  { palco: 'bg-grape-soft', mancha: '#c4b5fd', selo: 'bg-grape' },
  { palco: 'bg-tangerine-soft', mancha: '#fdba74', selo: 'bg-tangerine' },
  { palco: 'bg-rose-100', mancha: '#fda4af', selo: 'bg-love' },
];

type Props = {
  produto: ProdutoCatalogo;
  index: number;
  /** Quantas unidades deste sabor já estão na sacola. */
  naSacola: (estoqueId: number) => number;
  onAdicionar: (sabor: SaborEmEstoque) => void;
};

export function ProdutoCard({ produto, index, naSacola, onAdicionar }: Props) {
  const tom = TONS[index % TONS.length];
  const [selecionado, setSelecionado] = useState<SaborEmEstoque | null>(null);
  const [adicionado, setAdicionado] = useState(false);

  useEffect(() => {
    if (!adicionado) return;
    const t = setTimeout(() => setAdicionado(false), 1600);
    return () => clearTimeout(t);
  }, [adicionado]);

  const totalUnidades = produto.sabores.reduce((s, x) => s + x.quantidade, 0);
  const poucasUnidades = totalUnidades <= 5;
  const esgotouNaSacola = selecionado ? naSacola(selecionado.estoqueId) >= selecionado.quantidade : false;

  function adicionar() {
    if (!selecionado || esgotouNaSacola) return;
    onAdicionar(selecionado);
    setAdicionado(true);
  }

  return (
    <article
      id={`produto-${produto.id}`}
      aria-labelledby={`nome-produto-${produto.id}`}
      className="scroll-mt-28 flex flex-col rounded-[2rem] bg-white p-2.5 shadow-[0_2px_0_rgba(28,20,39,0.04),0_20px_40px_-24px_rgba(28,20,39,0.35)] ring-1 ring-black/5 transition-transform duration-500 hover:-translate-y-1 animate-fade-in-up"
      style={{ animationDelay: `${Math.min(index, 6) * 90}ms` }}
    >
      {/* Palco do produto */}
      <div className={`group relative h-56 sm:h-64 overflow-hidden rounded-[1.6rem] ${tom.palco}`}>
        <Blob cor={tom.mancha} className="w-[85%] left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-80" />

        {produto.imagem_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a URL é cadastrada pelo admin e pode vir de qualquer domínio
          <img
            src={produto.imagem_url}
            alt={produto.nome}
            loading={index < 2 ? 'eager' : 'lazy'}
            className="relative z-10 h-full w-full object-contain p-6 drop-shadow-[0_18px_18px_rgba(28,20,39,0.25)] transition-transform duration-700 group-hover:scale-105 group-hover:-rotate-3"
          />
        ) : (
          <div aria-hidden="true" className="relative z-10 grid h-full place-items-center font-display text-4xl uppercase tracking-wide text-white/90 drop-shadow">
            LOVEPOD
          </div>
        )}

        <div className="absolute left-3 top-3 z-20 flex flex-wrap gap-1.5">
          {poucasUnidades && (
            <span className="rounded-full bg-love px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">Últimas unidades</span>
          )}
        </div>
        <span className={`absolute right-3 top-3 z-20 grid w-16 h-16 place-items-center rounded-full ${tom.selo} text-center text-white shadow-lg rotate-6`}>
          <span className="leading-none">
            <span className="block text-xl font-extrabold">{produto.sabores.length}</span>
            <span className="block text-[9px] font-bold uppercase tracking-wider">{produto.sabores.length === 1 ? 'sabor' : 'sabores'}</span>
          </span>
        </span>
      </div>

      {/* Informações */}
      <div className="flex flex-1 flex-col px-3 pb-3 pt-4 sm:px-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={`nome-produto-${produto.id}`} className="font-display text-[1.7rem] uppercase leading-[0.95] text-ink break-words">
              {produto.nome}
            </h2>
            {produto.descricao && <p className="mt-1.5 text-sm text-zinc-500">{produto.descricao}</p>}
          </div>
          <Preco valor={produto.preco} className="shrink-0 text-[2.6rem] text-ink" />
        </div>

        <fieldset className="mt-5">
          <legend className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-zinc-400">Escolha o sabor</legend>
          <div className="flex flex-wrap gap-2">
            {produto.sabores.map((sabor) => {
              const ativo = selecionado?.id === sabor.id;
              const qtdSacola = naSacola(sabor.estoqueId);
              return (
                <button
                  key={sabor.id}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => setSelecionado(sabor)}
                  className={`relative inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 text-sm font-bold transition-all duration-200 active:scale-95 ${
                    ativo
                      ? 'border-grape bg-grape text-white shadow-[0_8px_20px_-8px_rgba(109,40,217,0.8)]'
                      : 'border-zinc-200 bg-white text-ink hover:border-grape/50'
                  }`}
                >
                  {sabor.nome}
                  {sabor.quantidade <= 2 && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${ativo ? 'bg-white/20 text-white' : 'bg-tangerine-soft text-orange-700'}`}>
                      {sabor.quantidade === 1 ? 'Última' : 'Últimas'}
                    </span>
                  )}
                  {qtdSacola > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 grid min-w-5 h-5 place-items-center rounded-full bg-tangerine px-1 text-[10px] font-extrabold text-white animate-pop">
                      <span className="sr-only">na sacola: </span>{qtdSacola}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-auto pt-5">
          <button
            type="button"
            onClick={adicionar}
            disabled={!selecionado || esgotouNaSacola}
            className={`flex w-full min-h-13 items-center justify-center gap-2.5 rounded-2xl px-4 text-sm font-extrabold uppercase tracking-wider transition-all duration-300 ${
              adicionado
                ? 'bg-emerald-500 text-white'
                : selecionado && !esgotouNaSacola
                  ? 'bg-ink text-white hover:bg-grape active:scale-[0.98]'
                  : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
            }`}
          >
            {adicionado ? (
              <>
                <svg aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                Na sacola!
              </>
            ) : !selecionado ? (
              'Escolha um sabor'
            ) : esgotouNaSacola ? (
              'Todo o estoque já está na sacola'
            ) : (
              <>
                <IconeSacola />
                Adicionar {selecionado.nome}
              </>
            )}
          </button>
          <p aria-live="polite" className="sr-only">{adicionado && selecionado ? `${produto.nome} ${selecionado.nome} adicionado à sacola` : ''}</p>
        </div>
      </div>
    </article>
  );
}
