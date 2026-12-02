"use client";

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { entrar, type Papel, type Perfil } from '@/lib/auth';
import { Blob } from '@/components/vitrine/ui';
import { Botao, Campo, classeInput } from './ui';

type Props = {
  titulo: string;
  subtitulo: string;
  papeis: Papel[];
  onEntrou: (perfil: Perfil) => void;
};

/** Tela de login do painel (admin e vendedor), no visual da marca. */
export function TelaLogin({ titulo, subtitulo, papeis, onEntrou }: Props) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (entrando) return;
    if (!email.trim() || !senha) return setErro('Preencha email e senha.');
    setEntrando(true);
    setErro('');
    const r = await entrar(email, senha, papeis);
    if ('erro' in r) {
      setErro(r.erro);
      setSenha('');
      setEntrando(false);
      return;
    }
    onEntrou(r.perfil);
  }

  return (
    <main className="relative min-h-dvh overflow-hidden bg-grape font-vitrine text-ink flex items-center justify-center p-4">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,#8b5cf6_0%,transparent_45%)]" />
      <Blob cor="#ff7a1a" className="w-[280px] -top-28 -right-24 opacity-90" />
      <Blob cor="#e3262f" className="w-[220px] -bottom-20 -left-20 opacity-80" />

      <div className="relative w-full max-w-sm">
        <div className="mb-5 flex flex-col items-center text-center text-white">
          <div className="relative w-20 h-20 drop-shadow-[0_15px_25px_rgba(30,0,60,0.45)]">
            <Image src="/logolove.png" alt="LOVEPOD" fill sizes="80px" className="object-contain" priority />
          </div>
          <h1 className="mt-2 font-display text-4xl uppercase leading-none">{titulo}</h1>
          <p className="mt-1.5 text-sm text-white/80">{subtitulo}</p>
        </div>

        <form onSubmit={enviar} className="space-y-4 rounded-[1.75rem] bg-white p-5 shadow-[0_30px_80px_-20px_rgba(30,0,60,0.6)] sm:p-6">
          <Campo rotulo="Email">
            {(id) => (
              <input id={id} type="email" inputMode="email" autoComplete="username" autoCapitalize="none" placeholder="voce@exemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} className={classeInput} />
            )}
          </Campo>
          <Campo rotulo="Senha">
            {(id) => (
              <div className="relative">
                <input id={id} type={mostrarSenha ? 'text' : 'password'} autoComplete="current-password" placeholder="Sua senha" value={senha} onChange={(e) => setSenha(e.target.value)} aria-invalid={!!erro} className={`${classeInput} pr-20`} />
                <button type="button" onClick={() => setMostrarSenha((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl px-3 py-1.5 text-xs font-extrabold text-grape hover:bg-grape-soft">
                  {mostrarSenha ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            )}
          </Campo>

          {erro && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{erro}</p>}

          <Botao type="submit" tamanho="lg" className="w-full" carregando={entrando}>Entrar</Botao>
        </form>

        <Link href="/" className="mt-4 block text-center text-sm font-bold text-white/80 hover:text-white">
          ← Voltar para a loja
        </Link>
      </div>
    </main>
  );
}
