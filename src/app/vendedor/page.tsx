"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { perfilAtual, type Papel } from '@/lib/auth';
import { TelaLogin } from '@/components/painel/TelaLogin';

const PAPEIS_PDV: Papel[] = ['vendedor', 'admin'];

export default function VendedorLogin() {
  const router = useRouter();

  // Já logado como vendedor: pula direto para a escolha da cidade
  useEffect(() => {
    perfilAtual()
      .then((perfil) => { if (perfil && PAPEIS_PDV.includes(perfil.papel)) router.replace('/vendedor/cidades'); })
      .catch(() => {});
  }, [router]);

  return (
    <TelaLogin
      titulo="Área de vendas"
      subtitulo="Entre com o email e a senha que o dono cadastrou para você."
      papeis={PAPEIS_PDV}
      onEntrou={() => router.push('/vendedor/cidades')}
    />
  );
}
