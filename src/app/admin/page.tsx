"use client";

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { perfilAtual, sair, type Perfil } from '@/lib/auth';
import { TelaLogin } from '@/components/painel/TelaLogin';
import { Botao, Carregando, Folha, Icone, Vazio, type NomeIcone } from '@/components/painel/ui';
import { useBase, useIndices, useVendas, type Periodo } from './dados';
import { AbaInicio } from './AbaInicio';
import { AbaVendas } from './AbaVendas';
import { AbaEstoque } from './AbaEstoque';
import { AbaProdutos } from './AbaProdutos';
import { AbaCidades } from './AbaCidades';
import { AbaImportar } from './AbaImportar';

type Aba = 'inicio' | 'vendas' | 'estoque' | 'produtos' | 'cidades' | 'importar';

const ABAS: { id: Aba; rotulo: string; icone: NomeIcone; principal: boolean }[] = [
  { id: 'inicio', rotulo: 'Início', icone: 'casa', principal: true },
  { id: 'vendas', rotulo: 'Vendas', icone: 'recibo', principal: true },
  { id: 'estoque', rotulo: 'Estoque', icone: 'caixa', principal: true },
  { id: 'produtos', rotulo: 'Produtos', icone: 'etiqueta', principal: true },
  { id: 'cidades', rotulo: 'Cidades', icone: 'mapa', principal: false },
  { id: 'importar', rotulo: 'Importar lista', icone: 'importar', principal: false },
];

const TITULOS: Record<Aba, string> = {
  inicio: 'Resumo', vendas: 'Vendas', estoque: 'Estoque', produtos: 'Produtos', cidades: 'Cidades', importar: 'Importar lista',
};

function lerAba(): Aba {
  if (typeof window === 'undefined') return 'inicio';
  const h = window.location.hash.slice(1) as Aba;
  return ABAS.some((a) => a.id === h) ? h : 'inicio';
}

export default function AdminPage() {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [verificando, setVerificando] = useState(true);
  const [aba, setAbaState] = useState<Aba>('inicio');
  const [periodo, setPeriodo] = useState<Periodo>('hoje');
  const [maisAberto, setMaisAberto] = useState(false);

  // Sessão: entra direto se já houver um admin logado
  useEffect(() => {
    setAbaState(lerAba());
    perfilAtual()
      .then((p) => { if (p?.papel === 'admin') setPerfil(p); })
      .catch(() => {})
      .finally(() => setVerificando(false));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') setPerfil(null);
    });
    const onHash = () => setAbaState(lerAba());
    window.addEventListener('hashchange', onHash);
    return () => { subscription.unsubscribe(); window.removeEventListener('hashchange', onHash); };
  }, []);

  // A aba fica no endereço (#estoque): o botão voltar do celular funciona e dá para salvar atalho
  const setAba = useCallback((a: Aba) => {
    setMaisAberto(false);
    if (window.location.hash !== `#${a}`) window.history.pushState(null, '', `#${a}`);
    setAbaState(a);
    window.scrollTo({ top: 0 });
  }, []);

  const logado = !!perfil;
  const { base, erro, atualizando, recarregar, definirQuantidadeLocal } = useBase(logado);
  const ind = useIndices(base);
  const precisaVendas = logado && (aba === 'inicio' || aba === 'vendas');
  const { vendas, erro: erroVendas, recarregar: recarregarVendas } = useVendas(precisaVendas, periodo);

  const atualizarTudo = useCallback(() => { recarregar(); if (precisaVendas) recarregarVendas(); }, [recarregar, recarregarVendas, precisaVendas]);

  if (verificando) return <main className="min-h-dvh bg-cream font-vitrine"><Carregando /></main>;
  if (!perfil) return <TelaLogin titulo="Painel do dono" subtitulo="Vendas, estoque e produtos num lugar só." papeis={['admin']} onEntrou={setPerfil} />;

  const erroGeral = erro || erroVendas;

  return (
    <div className="min-h-dvh bg-cream font-vitrine text-ink lg:flex">
      {/* Barra lateral (computador) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-black/5 bg-white p-4 lg:flex">
        <div className="flex items-center gap-2 px-2">
          <span className="relative w-10 h-10"><Image src="/logolove.png" alt="" fill sizes="40px" className="object-contain" /></span>
          <span className="font-display text-2xl uppercase">Lovepod</span>
        </div>
        <nav aria-label="Seções" className="mt-6 flex flex-col gap-1">
          {ABAS.map((a) => (
            <button key={a.id} type="button" onClick={() => setAba(a.id)} aria-current={aba === a.id ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left font-bold transition-colors ${aba === a.id ? 'bg-grape text-white' : 'text-zinc-600 hover:bg-zinc-100'}`}>
              <Icone nome={a.icone} /> {a.rotulo}
            </button>
          ))}
        </nav>
        <div className="mt-auto space-y-1 border-t border-zinc-100 pt-3">
          <Link href="/vendedor" className="flex items-center gap-3 rounded-2xl px-3 py-2.5 font-bold text-zinc-600 hover:bg-zinc-100"><Icone nome="recibo" /> Abrir o PDV</Link>
          <Link href="/" target="_blank" className="flex items-center gap-3 rounded-2xl px-3 py-2.5 font-bold text-zinc-600 hover:bg-zinc-100"><Icone nome="loja" /> Ver a loja</Link>
          <button type="button" onClick={() => sair()} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left font-bold text-zinc-600 hover:bg-zinc-100"><Icone nome="sair" /> Sair ({perfil.nome})</button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Topo */}
        <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 lg:px-8">
            <span className="relative w-9 h-9 shrink-0 lg:hidden"><Image src="/logolove.png" alt="" fill sizes="36px" className="object-contain" /></span>
            <h1 className="flex-1 truncate text-2xl font-extrabold">{TITULOS[aba]}</h1>
            <button type="button" onClick={atualizarTudo} aria-label="Atualizar dados" className="grid w-10 h-10 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`w-5 h-5 ${atualizando ? 'animate-spin' : ''}`}>
                <path d="M20 11a8 8 0 0 0-14.9-4M4 4v4h4M4 13a8 8 0 0 0 14.9 4M20 20v-4h-4" />
              </svg>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pt-4 pb-28 lg:px-8 lg:pb-12">
          {erroGeral && (
            <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800">
              <span><b>Parte dos dados não carregou.</b> {erroGeral}</span>
              <Botao variante="perigo" tamanho="sm" onClick={atualizarTudo}>Tentar de novo</Botao>
            </div>
          )}

          {!base ? (erro ? <Vazio titulo="Não foi possível abrir o painel." texto="Confira a internet." /> : <Carregando />) : (
            <>
              {aba === 'inicio' && <AbaInicio base={base} ind={ind} vendas={vendas} periodo={periodo} onPeriodo={setPeriodo} irPara={setAba} />}
              {aba === 'vendas' && <AbaVendas ind={ind} vendas={vendas} periodo={periodo} onPeriodo={setPeriodo} onMudou={atualizarTudo} />}
              {aba === 'estoque' && <AbaEstoque base={base} ind={ind} onMudou={recarregar} definirQuantidadeLocal={definirQuantidadeLocal} irParaImportar={() => setAba('importar')} />}
              {aba === 'produtos' && <AbaProdutos base={base} ind={ind} onMudou={recarregar} />}
              {aba === 'cidades' && <AbaCidades base={base} ind={ind} onMudou={recarregar} />}
              {aba === 'importar' && <AbaImportar base={base} ind={ind} onMudou={recarregar} />}
            </>
          )}
        </main>
      </div>

      {/* Barra de abas (celular) */}
      <nav aria-label="Seções" className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {ABAS.filter((a) => a.principal).map((a) => (
            <button key={a.id} type="button" onClick={() => setAba(a.id)} aria-current={aba === a.id ? 'page' : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-extrabold ${aba === a.id ? 'text-grape' : 'text-zinc-500'}`}>
              <span className={`grid h-8 w-12 place-items-center rounded-full transition-colors ${aba === a.id ? 'bg-grape-soft' : ''}`}><Icone nome={a.icone} /></span>
              {a.rotulo}
            </button>
          ))}
          <button type="button" onClick={() => setMaisAberto(true)} aria-current={!ABAS.find((a) => a.id === aba)?.principal ? 'page' : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-extrabold ${!ABAS.find((a) => a.id === aba)?.principal ? 'text-grape' : 'text-zinc-500'}`}>
            <span className={`grid h-8 w-12 place-items-center rounded-full ${!ABAS.find((a) => a.id === aba)?.principal ? 'bg-grape-soft' : ''}`}><Icone nome="mais" className="w-6 h-6" /></span>
            Mais
          </button>
        </div>
      </nav>

      <Folha aberta={maisAberto} onFechar={() => setMaisAberto(false)} titulo="Mais opções" subtitulo={`Conectado como ${perfil.nome}`}>
        <div className="grid gap-2">
          {ABAS.filter((a) => !a.principal).map((a) => (
            <button key={a.id} type="button" onClick={() => setAba(a.id)} className="flex min-h-14 items-center gap-3 rounded-2xl bg-zinc-50 px-4 text-left font-extrabold hover:bg-grape-soft">
              <Icone nome={a.icone} className="w-5 h-5 text-grape" /> {a.rotulo}
            </button>
          ))}
          <Link href="/vendedor" className="flex min-h-14 items-center gap-3 rounded-2xl bg-zinc-50 px-4 font-extrabold hover:bg-grape-soft"><Icone nome="recibo" className="w-5 h-5 text-grape" /> Abrir o PDV (vender)</Link>
          <Link href="/" target="_blank" className="flex min-h-14 items-center gap-3 rounded-2xl bg-zinc-50 px-4 font-extrabold hover:bg-grape-soft"><Icone nome="loja" className="w-5 h-5 text-grape" /> Ver a loja</Link>
          <button type="button" onClick={() => sair()} className="flex min-h-14 items-center gap-3 rounded-2xl bg-zinc-50 px-4 text-left font-extrabold text-red-600 hover:bg-red-50"><Icone nome="sair" className="w-5 h-5" /> Sair</button>
        </div>
      </Folha>
    </div>
  );
}
