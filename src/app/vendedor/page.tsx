"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { entrar, perfilAtual, type Papel } from '@/lib/auth';

const PAPEIS_PDV: Papel[] = ['vendedor', 'admin'];

export default function VendedorLogin() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [entrando, setEntrando] = useState(false);
  const router = useRouter();

  // Já logado como vendedor: pula direto para a escolha da cidade
  useEffect(() => {
    perfilAtual()
      .then((perfil) => { if (perfil && PAPEIS_PDV.includes(perfil.papel)) router.replace('/vendedor/cidades'); })
      .catch(() => {});
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (entrando) return;

    if (!email.trim() || !senha) {
      setErro("Preencha email e senha.");
      return;
    }

    setEntrando(true);
    setErro("");
    const resultado = await entrar(email, senha, PAPEIS_PDV);
    if ('erro' in resultado) {
      setErro(resultado.erro);
      setSenha("");
      setEntrando(false);
      return;
    }
    router.push('/vendedor/cidades'); // Próximo passo: escolher a cidade
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6 relative overflow-hidden">
      {/* Efeito de fundo */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-pink-600/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="bg-zinc-900/40 border border-white/5 p-8 sm:p-10 rounded-[2.5rem] w-full max-w-md shadow-2xl backdrop-blur-xl relative z-10 animate-in fade-in zoom-in-95 duration-700">
        <div className="text-center mb-8">
          <div className="relative w-32 h-16 mx-auto mb-4">
             <Image src="/logolove.png" alt="Logo" fill className="object-contain" />
          </div>
          <h1 className="text-xl font-black text-white uppercase tracking-widest">Acesso Vendedor</h1>
          <p className="text-[10px] uppercase tracking-[0.3em] mt-2 font-bold text-pink-500">Área de Vendas</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="vendedor-email" className="text-[11px] uppercase tracking-widest text-zinc-400 font-bold ml-2">Email</label>
            <input
              type="email"
              id="vendedor-email"
              autoComplete="username"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-black/50 border border-white/10 rounded-2xl h-14 px-6 text-white focus:border-pink-500 outline-none transition-all"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="vendedor-senha" className="text-[11px] uppercase tracking-widest text-zinc-400 font-bold ml-2">Senha</label>
            <input
              type="password"
              id="vendedor-senha"
              autoComplete="current-password"
              placeholder="••••••••"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={`w-full bg-black/50 border ${erro ? 'border-red-500' : 'border-white/10'} rounded-2xl h-14 px-6 text-white focus:border-pink-500 outline-none transition-all`}
            />
          </div>

          {erro && <p role="alert" className="text-red-400 text-sm font-bold text-center">{erro}</p>}

          <button
            type="submit"
            disabled={entrando}
            className="w-full bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 disabled:opacity-60 text-white font-black uppercase tracking-widest h-14 rounded-2xl transition-all active:scale-95 shadow-[0_0_30px_rgba(236,72,153,0.3)] mt-4"
          >
            {entrando ? 'Entrando...' : 'Entrar no Sistema'}
          </button>

          <Link href="/" className="block text-center text-zinc-400 hover:text-white text-xs uppercase font-bold transition-colors pt-4">
            Voltar para o site público
          </Link>
        </form>
      </div>
    </div>
  );
}
