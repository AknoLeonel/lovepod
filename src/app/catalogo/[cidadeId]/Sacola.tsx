"use client";

import { useEffect, useRef } from 'react';
import { formatBRL } from '@/lib/format';
import { IconeSacola, IconeWhatsApp } from '@/components/vitrine/ui';

export type ItemSacola = {
  estoqueId: number;
  produtoNome: string;
  saborNome: string;
  preco: number;
  quantidade: number;
  /** Estoque disponível do sabor: a sacola não passa disso. */
  max: number;
};

type Props = {
  cidade: string;
  numeroWhatsApp: string;
  itens: ItemSacola[];
  aberta: boolean;
  onAbrir: () => void;
  onFechar: () => void;
  onAlterarQuantidade: (estoqueId: number, quantidade: number) => void;
};

export function totalDaSacola(itens: ItemSacola[]) {
  return {
    unidades: itens.reduce((s, i) => s + i.quantidade, 0),
    valor: itens.reduce((s, i) => s + i.preco * i.quantidade, 0),
  };
}

export function mensagemDoPedido(cidade: string, itens: ItemSacola[]) {
  const { valor } = totalDaSacola(itens);
  const linhas = itens.map(
    (i) => `• ${i.quantidade}x ${i.produtoNome} - ${i.saborNome} (${formatBRL(i.preco * i.quantidade)})`
  );
  return [
    '*LOVEPOD - NOVO PEDIDO* 🛍️',
    '',
    `*Cidade:* ${cidade}`,
    '',
    ...linhas,
    '',
    `*Total:* ${formatBRL(valor)}`,
    '',
    '_Como gostaria de realizar o pagamento?_',
  ].join('\n');
}

export function Sacola({ cidade, numeroWhatsApp, itens, aberta, onAbrir, onFechar, onAlterarQuantidade }: Props) {
  const { unidades, valor } = totalDaSacola(itens);
  const painelRef = useRef<HTMLDivElement>(null);
  const linkWhats = `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensagemDoPedido(cidade, itens))}`;

  // Esc fecha, foco vai para o painel e a página de trás não rola
  useEffect(() => {
    if (!aberta) return;
    const anterior = document.activeElement as HTMLElement | null;
    painelRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      anterior?.focus();
    };
  }, [aberta, onFechar]);

  if (unidades === 0 && !aberta) return null;

  return (
    <>
      {/* Barra flutuante */}
      {!aberta && unidades > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none">
          <div className="mx-auto flex max-w-xl items-center gap-2 rounded-[1.4rem] bg-ink p-2 text-white shadow-[0_20px_50px_-10px_rgba(28,20,39,0.6)] pointer-events-auto animate-fade-in-up">
            <button
              type="button"
              onClick={onAbrir}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-2 text-left hover:bg-white/10 transition-colors"
            >
              <span className="relative grid w-10 h-10 shrink-0 place-items-center rounded-xl bg-white/10">
                <IconeSacola />
                <span key={unidades} className="absolute -right-1.5 -top-1.5 grid min-w-5 h-5 place-items-center rounded-full bg-tangerine px-1 text-[10px] font-extrabold animate-pop">{unidades}</span>
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-white/60">Ver sacola</span>
                <span className="block font-extrabold">{formatBRL(valor)}</span>
              </span>
            </button>
            <a
              href={linkWhats}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 shrink-0 items-center gap-2 rounded-2xl bg-[#25d366] px-4 text-sm font-extrabold uppercase tracking-wide text-ink hover:brightness-105 active:scale-[0.97] transition"
            >
              <IconeWhatsApp />
              Finalizar
            </a>
          </div>
        </div>
      )}

      {/* Painel da sacola */}
      {aberta && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <div aria-hidden="true" onClick={onFechar} className="absolute inset-0 bg-ink/60 backdrop-blur-sm animate-in fade-in" />
          <div
            ref={painelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-sacola"
            tabIndex={-1}
            className="relative flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-[2rem] bg-white text-ink shadow-2xl outline-none sm:rounded-[2rem] animate-sheet-up sm:animate-pop"
          >
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
              <h2 id="titulo-sacola" className="font-display text-3xl uppercase leading-none">Sua sacola</h2>
              <button type="button" onClick={onFechar} aria-label="Fechar sacola" className="grid w-10 h-10 place-items-center rounded-full bg-zinc-100 hover:bg-zinc-200 transition-colors">
                <svg aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>

            {itens.length === 0 ? (
              <p className="px-5 pb-8 pt-2 text-zinc-500">Sua sacola está vazia. Escolha um sabor e toque em adicionar.</p>
            ) : (
              <>
                <ul className="custom-scrollbar flex-1 overflow-y-auto px-5 divide-y divide-zinc-100">
                  {itens.map((item) => (
                    <li key={item.estoqueId} className="flex items-center gap-3 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-extrabold leading-tight">{item.produtoNome}</p>
                        <p className="text-sm text-zinc-500 leading-tight mt-0.5">{item.saborNome}</p>
                        <p className="mt-1 text-sm font-extrabold tabular-nums text-grape">
                          {formatBRL(item.preco * item.quantidade)}
                          {item.quantidade > 1 && <span className="ml-1 font-semibold text-zinc-400">({formatBRL(item.preco)} cada)</span>}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center rounded-full bg-zinc-100 p-1" role="group" aria-label={`Quantidade de ${item.produtoNome} ${item.saborNome}`}>
                        <button
                          type="button"
                          onClick={() => onAlterarQuantidade(item.estoqueId, item.quantidade - 1)}
                          aria-label={item.quantidade === 1 ? 'Remover da sacola' : 'Diminuir quantidade'}
                          className="grid w-9 h-9 place-items-center rounded-full bg-white text-lg font-bold shadow-sm hover:text-love transition-colors"
                        >
                          {item.quantidade === 1 ? (
                            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
                          ) : '−'}
                        </button>
                        <span className="w-8 text-center font-extrabold tabular-nums">{item.quantidade}</span>
                        <button
                          type="button"
                          onClick={() => onAlterarQuantidade(item.estoqueId, item.quantidade + 1)}
                          disabled={item.quantidade >= item.max}
                          aria-label="Aumentar quantidade"
                          className="grid w-9 h-9 place-items-center rounded-full bg-white text-lg font-bold shadow-sm hover:text-grape transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          +
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-zinc-100 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-bold text-zinc-500">{unidades} {unidades === 1 ? 'item' : 'itens'} · {cidade}</span>
                    <span className="text-2xl font-extrabold">{formatBRL(valor)}</span>
                  </div>
                  <a
                    href={linkWhats}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-[#25d366] px-4 font-extrabold uppercase tracking-wider text-ink hover:brightness-105 active:scale-[0.98] transition"
                  >
                    <IconeWhatsApp className="w-6 h-6" />
                    Finalizar no WhatsApp
                  </a>
                  <p className="mt-2.5 text-center text-xs text-zinc-400">O pagamento e a entrega são combinados na conversa.</p>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
