"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { perfilAtual, type Perfil } from '@/lib/auth';

/**
 * Garante que há um vendedor (ou admin) logado. Enquanto confere, devolve null;
 * sem sessão válida, manda para a tela de login do vendedor.
 */
export function useSessaoVendedor(): Perfil | null {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  useEffect(() => {
    let ativo = true;
    perfilAtual()
      .then((p) => {
        if (!ativo) return;
        if (p && (p.papel === 'vendedor' || p.papel === 'admin')) setPerfil(p);
        else router.replace('/vendedor');
      })
      .catch(() => { if (ativo) router.replace('/vendedor'); });

    // Saiu em outra aba ou a sessão expirou: volta para o login
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') router.replace('/vendedor');
    });

    return () => { ativo = false; subscription.unsubscribe(); };
  }, [router]);

  return perfil;
}
