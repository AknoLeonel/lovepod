"use client";

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { sair } from '@/lib/auth';
import { useSessaoVendedor } from '@/lib/useSessaoVendedor';
import { Botao, Carregando, Icone, Vazio } from '@/components/painel/ui';
import { CHAVE_ULTIMA_CIDADE } from '@/lib/pdv';

type Cidade = { id: number; nome: string };

export default function VendedorCidades() {
  const router = useRouter();
  const perfil = useSessaoVendedor();
  const [cidades, setCidades] = useState<Cidade[] | null>(null);
  const [erro, setErro] = useState(false);
  const [ultima, setUltima] = useState<string | null>(null);

  useEffect(() => {
    try { setUltima(localStorage.getItem(CHAVE_ULTIMA_CIDADE)); } catch {}
  }, []);

  useEffect(() => {
    if (!perfil) return;
    supabase.from('cidades').select('id, nome').eq('ativa', true).order('nome').then(({ data, error }) => {
      setErro(!!error);
      setCidades(data ?? []);
    });
  }, [perfil]);

  async function handleSair() {
    await sair();
    router.push('/vendedor');
  }

  const recente = cidades?.find((c) => String(c.id) === ultima);

  return (
    <main className="min-h-dvh bg-cream font-vitrine text-ink">
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 shrink-0"><Image src="/logolove.png" alt="" fill sizes="40px" className="object-contain" /></div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-500">Olá,</p>
              <p className="truncate font-extrabold leading-tight">{perfil?.nome ?? '...'}</p>
            </div>
          </div>
          <Botao variante="fantasma" tamanho="sm" onClick={handleSair}><Icone nome="sair" className="w-4 h-4" /> Sair</Botao>
        </div>
      </header>

      <div className="mx-auto max-w-lg px-4 pb-10 pt-6">
        <h1 className="font-display text-4xl uppercase leading-none">Onde você está vendendo?</h1>
        <p className="mt-2 text-sm text-zinc-500">O estoque e os preços mudam de cidade para cidade.</p>

        {!perfil || cidades === null ? (
          <Carregando />
        ) : erro ? (
          <div className="mt-6"><Vazio titulo="Não foi possível carregar as cidades." texto="Confira a internet e recarregue a página." /></div>
        ) : cidades.length === 0 ? (
          <div className="mt-6"><Vazio titulo="Nenhuma cidade ativa." texto="Peça para o dono ativar uma cidade no painel." /></div>
        ) : (
          <>
            {recente && (
              <Link
                href={`/vendedor/vender/${recente.id}`}
                className="mt-6 flex items-center justify-between gap-3 rounded-3xl bg-grape p-5 text-white shadow-[0_16px_40px_-16px_rgba(109,40,217,0.9)] active:scale-[0.98] transition-transform"
              >
                <span className="min-w-0">
                  <span className="block text-xs font-bold uppercase tracking-wider text-white/70">Continuar em</span>
                  <span className="block truncate text-2xl font-extrabold">{recente.nome}</span>
                </span>
                <span className="grid w-12 h-12 shrink-0 place-items-center rounded-full bg-tangerine"><Icone nome="seta" /></span>
              </Link>
            )}
            <nav aria-label="Cidades" className="mt-4 grid gap-3">
              {cidades.filter((c) => c.id !== recente?.id).map((c) => (
                <Link
                  key={c.id}
                  href={`/vendedor/vender/${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-3xl bg-white px-5 py-4 ring-1 ring-black/5 hover:ring-grape/40 active:scale-[0.98] transition"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="grid w-10 h-10 shrink-0 place-items-center rounded-2xl bg-grape-soft text-grape"><Icone nome="mapa" /></span>
                    <span className="truncate text-lg font-extrabold">{c.nome}</span>
                  </span>
                  <Icone nome="seta" className="w-5 h-5 text-zinc-400" />
                </Link>
              ))}
            </nav>
          </>
        )}
      </div>
    </main>
  );
}
