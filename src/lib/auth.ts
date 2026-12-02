import { supabase } from '@/lib/supabase';

export type Papel = 'admin' | 'vendedor';
export type Perfil = { nome: string; papel: Papel };

/** Perfil do usuário logado, ou null se ninguém estiver logado ou o usuário não tiver perfil. */
export async function perfilAtual(): Promise<Perfil | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const { data, error } = await supabase
    .from('perfis')
    .select('nome, papel')
    .eq('user_id', session.user.id)
    .maybeSingle();
  if (error) throw error;
  return (data as Perfil | null) ?? null;
}

/**
 * Faz login com email e senha e confere se o usuário tem um dos papéis aceitos.
 * Se não tiver, desloga de novo e devolve a mensagem de erro.
 */
export async function entrar(email: string, senha: string, papeis: Papel[]): Promise<{ perfil: Perfil } | { erro: string }> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
  if (error) {
    return { erro: error.message === 'Invalid login credentials' ? 'Email ou senha incorretos.' : error.message };
  }
  try {
    const perfil = await perfilAtual();
    if (perfil && papeis.includes(perfil.papel)) return { perfil };
  } catch {
    await supabase.auth.signOut();
    return { erro: 'Não foi possível carregar seu perfil. Tente de novo.' };
  }
  await supabase.auth.signOut();
  return { erro: 'Este usuário não tem acesso a esta área.' };
}

export async function sair() {
  await supabase.auth.signOut();
}
