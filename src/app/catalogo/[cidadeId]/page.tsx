"use client";

import Link from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useState, use } from 'react';
import { carregarCatalogoDaCidade, type Catalogo, type ProdutoCatalogo, type SaborEmEstoque } from '@/lib/catalogo';
import { Blob, IconeSacola, SeloMaiorIdade } from '@/components/vitrine/ui';
import { ProdutoCard } from './ProdutoCard';
import { Sacola, totalDaSacola, type ItemSacola } from './Sacola';

const NUMERO_WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMERO ?? "5577999371685";

type Estado =
  | { status: 'carregando' }
  | { status: 'erro' }
  | { status: 'pronto'; catalogo: Catalogo };

function TelaCentral({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-cream text-ink font-vitrine flex flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="relative w-20 h-20 mb-2">
        <Image src="/logolove.png" alt="" fill sizes="80px" className="object-contain" />
      </div>
      {children}
    </main>
  );
}

function Carregando() {
  return (
    <main className="min-h-dvh bg-cream font-vitrine" aria-busy="true">
      <div role="status" className="sr-only">Carregando catálogo</div>
      <div className="h-16 border-b border-black/5 bg-white/80" />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-5 space-y-6">
        <div className="h-44 sm:h-56 rounded-[2rem] bg-grape/15 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-[2rem] bg-white p-2.5 ring-1 ring-black/5">
              <div className="h-56 rounded-[1.6rem] bg-zinc-100 animate-pulse" />
              <div className="p-4 space-y-3">
                <div className="h-7 w-2/3 rounded-lg bg-zinc-100 animate-pulse" />
                <div className="h-9 w-full rounded-full bg-zinc-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export default function CatalogoCidade({ params }: { params: Promise<{ cidadeId: string }> }) {
  const { cidadeId } = use(params);

  const [estado, setEstado] = useState<Estado>({ status: 'carregando' });
  const [sacola, setSacola] = useState<ItemSacola[]>([]);
  const [sacolaAberta, setSacolaAberta] = useState(false);

  const carregar = useCallback(async () => {
    try {
      setEstado({ status: 'pronto', catalogo: await carregarCatalogoDaCidade(cidadeId) });
    } catch {
      setEstado({ status: 'erro' });
    }
  }, [cidadeId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const naSacola = useCallback(
    (estoqueId: number) => sacola.find((i) => i.estoqueId === estoqueId)?.quantidade ?? 0,
    [sacola]
  );

  const adicionar = useCallback((produto: ProdutoCatalogo, sabor: SaborEmEstoque) => {
    setSacola((atual) => {
      const existente = atual.find((i) => i.estoqueId === sabor.estoqueId);
      if (existente) {
        return atual.map((i) =>
          i.estoqueId === sabor.estoqueId ? { ...i, quantidade: Math.min(i.quantidade + 1, i.max) } : i
        );
      }
      return [
        ...atual,
        { estoqueId: sabor.estoqueId, produtoNome: produto.nome, saborNome: sabor.nome, preco: produto.preco, quantidade: 1, max: sabor.quantidade },
      ];
    });
  }, []);

  const alterarQuantidade = useCallback((estoqueId: number, quantidade: number) => {
    setSacola((atual) =>
      quantidade <= 0
        ? atual.filter((i) => i.estoqueId !== estoqueId)
        : atual.map((i) => (i.estoqueId === estoqueId ? { ...i, quantidade: Math.min(quantidade, i.max) } : i))
    );
  }, []);

  const fecharSacola = useCallback(() => setSacolaAberta(false), []);

  if (estado.status === 'carregando') return <Carregando />;

  if (estado.status === 'erro') {
    return (
      <TelaCentral>
        <p className="font-display text-3xl uppercase">Ops, deu ruim</p>
        <p className="text-sm text-zinc-500">Não foi possível carregar o catálogo. Confira sua conexão e tente de novo.</p>
        <button onClick={() => { setEstado({ status: 'carregando' }); carregar(); }} className="mt-2 px-6 py-3 bg-grape hover:bg-grape-dark rounded-full text-white font-extrabold transition-colors">Tentar novamente</button>
      </TelaCentral>
    );
  }

  const { cidade, produtos } = estado.catalogo;

  if (!cidade) {
    return (
      <TelaCentral>
        <p className="font-display text-3xl uppercase">Cidade não encontrada</p>
        <Link href="/" className="mt-2 px-6 py-3 bg-grape hover:bg-grape-dark rounded-full text-white font-extrabold transition-colors">Escolher cidade</Link>
      </TelaCentral>
    );
  }

  const totalSabores = produtos.reduce((s, p) => s + p.sabores.length, 0);
  const { unidades } = totalDaSacola(sacola);

  return (
    <main className={`min-h-dvh bg-cream text-ink font-vitrine selection:bg-tangerine selection:text-white ${unidades > 0 ? 'pb-32' : 'pb-12'}`}>

      {/* Barra do topo */}
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link href="/" aria-label="LOVEPOD - escolher outra cidade" className="relative w-11 h-11 shrink-0 hover:scale-105 transition-transform">
            <Image src="/logolove.png" alt="" fill sizes="44px" className="object-contain" priority />
          </Link>

          <Link href="/" className="group flex min-w-0 items-center gap-2 rounded-full bg-grape-soft px-3.5 py-2 text-sm hover:bg-grape hover:text-white transition-colors">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.2)]" />
            <span className="truncate font-extrabold">{cidade.nome}</span>
            <span className="text-xs font-bold text-grape group-hover:text-white/80">trocar</span>
          </Link>

          <button
            type="button"
            onClick={() => setSacolaAberta(true)}
            aria-label={`Abrir sacola, ${unidades} ${unidades === 1 ? 'item' : 'itens'}`}
            className="relative grid w-11 h-11 shrink-0 place-items-center rounded-full bg-ink text-white hover:bg-grape transition-colors"
          >
            <IconeSacola />
            {unidades > 0 && (
              <span key={unidades} className="absolute -right-1 -top-1 grid min-w-5 h-5 place-items-center rounded-full bg-tangerine px-1 text-[10px] font-extrabold animate-pop">{unidades}</span>
            )}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">

        {/* Destaque da cidade */}
        <section className="relative mt-5 overflow-hidden rounded-[2rem] bg-grape px-6 py-8 text-white sm:px-10 sm:py-12 animate-fade-in-up">
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,#8b5cf6_0%,transparent_55%)]" />
          <Blob cor="#ff7a1a" className="w-[260px] sm:w-[360px] -right-16 -top-20 rotate-45" />
          <Blob cor="#e3262f" className="w-[140px] sm:w-[200px] right-24 -bottom-24 opacity-90 hidden sm:block" />
          <div aria-hidden="true" className="absolute right-4 sm:right-14 top-1/2 -translate-y-1/2 w-24 h-24 sm:w-36 sm:h-36 animate-float drop-shadow-[0_20px_25px_rgba(30,0,60,0.45)]">
            <Image src="/logolove.png" alt="" fill sizes="144px" className="object-contain" />
          </div>

          <div className="relative max-w-[60%] sm:max-w-md">
            <p className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em]">Entrega expressa</p>
            <h1 className="mt-3 font-display uppercase leading-[0.92] text-4xl sm:text-6xl">
              Pods em <span className="text-tangerine">{cidade.nome}</span>
            </h1>
            <p className="mt-3 text-sm sm:text-base text-white/80">
              {produtos.length > 0
                ? `${produtos.length} ${produtos.length === 1 ? 'modelo' : 'modelos'} e ${totalSabores} sabores no estoque agora. Monte sua sacola e finalize no WhatsApp.`
                : 'Estoque sendo reposto.'}
            </p>
          </div>
        </section>

        {produtos.length === 0 ? (
          <div className="mt-6 rounded-[2rem] bg-white px-6 py-16 text-center ring-1 ring-black/5">
            <p className="font-display text-3xl uppercase">Estoque zerado</p>
            <p className="mt-2 text-zinc-500">Nenhum pod disponível em {cidade.nome} agora. Volte daqui a pouco!</p>
          </div>
        ) : (
          <>
            {/* Atalhos para os modelos */}
            {produtos.length > 1 && (
              <nav aria-label="Modelos" className="-mx-4 mt-6 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
                <ul className="flex w-max gap-2">
                  {produtos.map((p) => (
                    <li key={p.id}>
                      <a href={`#produto-${p.id}`} className="block whitespace-nowrap rounded-full border-2 border-zinc-200 bg-white px-4 py-2 text-sm font-bold hover:border-grape hover:text-grape transition-colors">
                        {p.nome}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {produtos.map((produto, index) => (
                <ProdutoCard
                  key={produto.id}
                  produto={produto}
                  index={index}
                  naSacola={naSacola}
                  onAdicionar={(sabor) => adicionar(produto, sabor)}
                />
              ))}
            </div>
          </>
        )}

        <footer className="mt-12 flex flex-col items-center gap-2 text-center text-zinc-500">
          <SeloMaiorIdade />
          <p className="text-xs">Estoque e preços válidos para {cidade.nome}.</p>
        </footer>
      </div>

      <Sacola
        cidade={cidade.nome}
        numeroWhatsApp={NUMERO_WHATSAPP}
        itens={sacola}
        aberta={sacolaAberta}
        onAbrir={() => setSacolaAberta(true)}
        onFechar={fecharSacola}
        onAlterarQuantidade={alterarQuantidade}
      />
    </main>
  );
}
