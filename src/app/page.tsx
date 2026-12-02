import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import Image from 'next/image';
import { Metadata, Viewport } from 'next';
import { Blob, SeloMaiorIdade } from '@/components/vitrine/ui';

// 🚀 OTIMIZAÇÃO DE SEO 100% COMPLETA
export const metadata: Metadata = {
  title: 'LOVEPOD | O Melhor Pod Descartável da Região',
  description: 'Entrega expressa de pods descartáveis. Selecione sua cidade e acesse o catálogo VIP. Atendemos Formosa, Barreiras e Corrente.',
  keywords: ['pod descartável', 'vape', 'comprar pod', 'ignite', 'elfbar', 'lovepod', 'formosa', 'barreiras', 'corrente'],
  authors: [{ name: 'LOVEPOD' }],
  openGraph: {
    title: 'LOVEPOD | Escolha sua Cidade',
    description: 'Entrega rápida de pods descartáveis. Selecione sua cidade para ver o estoque em tempo real.',
    type: 'website',
    locale: 'pt_BR',
    siteName: 'LOVEPOD',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LOVEPOD | Escolha sua Cidade',
    description: 'Entrega rápida de pods descartáveis. Estoque em tempo real.',
  },
  robots: {
    index: true,
    follow: true,
  }
};

export const viewport: Viewport = {
  themeColor: '#6d28d9',
};

// Cache agressivo (60 segundos)
export const revalidate = 60;

const DESTAQUES = [
  { titulo: 'Entrega expressa', texto: 'Na sua porta rapidinho' },
  { titulo: 'Estoque real', texto: 'Só aparece o que tem' },
  { titulo: 'Pedido no Zap', texto: 'Sem cadastro, sem enrolação' },
];

export default async function Home() {
  const { data: cidades, error } = await supabase
    .from('cidades')
    .select('id, nome')
    .eq('ativa', true)
    .order('nome');

  return (
    <main className="relative min-h-dvh overflow-hidden bg-grape text-white font-vitrine selection:bg-tangerine selection:text-white">
      {/* Fundo: roxo com manchas laranja/vermelho, como nas artes da marca */}
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,#8b5cf6_0%,transparent_45%),radial-gradient(circle_at_90%_90%,#4c1d95_0%,transparent_50%)]" />
      <Blob cor="#ff7a1a" className="w-[260px] -top-36 -right-36 sm:w-[420px] sm:-top-40 sm:-right-32 opacity-90 rotate-12" />
      <Blob cor="#e3262f" className="w-[300px] -bottom-24 -left-24 opacity-80 -rotate-45" />
      <Blob cor="#a78bfa" className="w-[180px] top-1/3 -left-20 opacity-40" />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 py-6 sm:px-8 sm:py-10">

        <div className="flex flex-1 flex-col items-center justify-center gap-6 sm:gap-8 lg:flex-row lg:gap-16">

          {/* Chamada principal */}
          <header className="flex flex-col items-center text-center lg:flex-1 lg:items-start lg:text-left animate-fade-in-up">
            <h1 className="sr-only">LOVEPOD</h1>
            <div className="relative w-24 h-24 sm:w-44 sm:h-44 animate-float drop-shadow-[0_25px_35px_rgba(30,0,60,0.45)]">
              <Image src="/logolove.png" alt="Logo LOVEPOD" fill sizes="176px" className="object-contain" priority />
            </div>

            <p className="mt-3 sm:mt-4 font-display uppercase leading-[0.92] text-[2.75rem] sm:text-7xl">
              Sua vibe,
              <span className="block text-tangerine">seu pod.</span>
            </p>
            <p className="mt-3 sm:mt-4 max-w-sm text-sm sm:text-lg text-white/80 leading-relaxed">
              Pods descartáveis com entrega expressa. Escolha sua cidade e veja o que tem no estoque agora.
            </p>

            <ul className="mt-8 hidden lg:grid grid-cols-3 gap-3 w-full max-w-lg">
              {DESTAQUES.map((d) => (
                <li key={d.titulo} className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 backdrop-blur-sm">
                  <p className="text-sm font-extrabold">{d.titulo}</p>
                  <p className="text-xs text-white/70 mt-0.5">{d.texto}</p>
                </li>
              ))}
            </ul>
          </header>

          {/* Escolha da cidade */}
          <section aria-labelledby="titulo-cidades" className="w-full max-w-md lg:flex-1 animate-fade-in-up [animation-delay:150ms]">
            <div className="rounded-[2rem] bg-white text-ink p-5 sm:p-7 shadow-[0_30px_80px_-20px_rgba(30,0,60,0.6)]">
              <div className="flex items-center justify-between gap-3">
                <h2 id="titulo-cidades" className="font-display uppercase text-[1.7rem] sm:text-3xl leading-none">Onde você está?</h2>
                <span className="shrink-0 rounded-full bg-tangerine px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">Entrega rápida</span>
              </div>
              <p className="mt-2 text-sm text-zinc-500">Os preços e sabores mudam de cidade para cidade.</p>

              <nav aria-label="Cidades atendidas" className="mt-5 flex flex-col gap-3">
                {error ? (
                  <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
                    <p className="font-bold">Sistema temporariamente indisponível.</p>
                    <p className="opacity-80 mt-1">Recarregue a página em instantes.</p>
                  </div>
                ) : !cidades || cidades.length === 0 ? (
                  <div className="rounded-2xl bg-zinc-100 p-4 text-sm text-zinc-600">
                    Nenhuma cidade disponível no momento.
                  </div>
                ) : (
                  cidades.map((cidade, index) => (
                    <Link
                      key={cidade.id}
                      href={`/catalogo/${cidade.id}`}
                      className="group flex items-center justify-between gap-4 rounded-2xl bg-grape-soft px-4 py-3.5 transition-all duration-300 hover:bg-grape hover:text-white hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-10px_rgba(109,40,217,0.7)] active:scale-[0.98] animate-fade-in-up"
                      style={{ animationDelay: `${250 + index * 80}ms` }}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span aria-hidden="true" className="grid place-items-center w-10 h-10 shrink-0 rounded-xl bg-white text-grape shadow-sm">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
                        </span>
                        <span className="truncate text-lg font-extrabold">{cidade.nome}</span>
                      </span>
                      <span aria-hidden="true" className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-tangerine text-white transition-transform duration-300 group-hover:translate-x-1">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
                      </span>
                    </Link>
                  ))
                )}
              </nav>
            </div>

            <ul className="mt-3 grid grid-cols-3 gap-2 lg:hidden">
              {DESTAQUES.map((d) => (
                <li key={d.titulo} className="rounded-2xl bg-white/10 border border-white/15 px-2 py-2.5 text-center backdrop-blur-sm">
                  <p className="text-xs font-extrabold leading-tight">{d.titulo}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <footer className="mt-8 flex justify-center text-white/75">
          <SeloMaiorIdade />
        </footer>
      </div>
    </main>
  );
}
