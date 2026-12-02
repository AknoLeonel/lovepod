"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';

export type Cidade = { id: number; nome: string; ativa: boolean };
export type Produto = { id: number; nome: string; descricao: string | null; preco: number; imagem_url: string | null };
export type Sabor = { id: number; produto_id: number; nome: string };
export type Estoque = { id: number; cidade_id: number; produto_id: number; sabor_id: number; quantidade: number };
export type PrecoCidade = { produto_id: number; cidade_id: number; preco: number };
export type Venda = {
  id: number; quantidade: number; valor_total: number; metodo_pagamento: string; vendedor_nome: string;
  vendedor_id: string | null; created_at: string; cidade_id: number; produto_id: number; sabor_id: number;
};

export type Base = {
  cidades: Cidade[];
  produtos: Produto[];
  sabores: Sabor[];
  estoque: Estoque[];
  precos: PrecoCidade[];
};

/** Cadastros e estoque (tabelas pequenas): carregados juntos e recarregados após cada alteração. */
export function useBase(ativo: boolean) {
  const [base, setBase] = useState<Base | null>(null);
  const [erro, setErro] = useState('');
  const [atualizando, setAtualizando] = useState(false);

  const recarregar = useCallback(async () => {
    setAtualizando(true);
    const [c, p, s, e, pp] = await Promise.all([
      supabase.from('cidades').select('id, nome, ativa').order('nome'),
      supabase.from('produtos').select('id, nome, descricao, preco, imagem_url').order('nome'),
      supabase.from('sabores').select('id, produto_id, nome').order('nome'),
      supabase.from('estoque').select('id, cidade_id, produto_id, sabor_id, quantidade'),
      supabase.from('produto_precos').select('produto_id, cidade_id, preco'),
    ]);
    const falha = [c, p, s, e, pp].find((r) => r.error);
    setErro(falha?.error?.message ?? '');
    if (!falha) {
      setBase({
        cidades: c.data as Cidade[],
        produtos: (p.data as Produto[]).map((x) => ({ ...x, preco: Number(x.preco) })),
        sabores: s.data as Sabor[],
        estoque: e.data as Estoque[],
        precos: (pp.data as PrecoCidade[]).map((x) => ({ ...x, preco: Number(x.preco) })),
      });
    }
    setAtualizando(false);
  }, []);

  useEffect(() => { if (ativo) recarregar(); }, [ativo, recarregar]);

  /** Atualiza uma linha de estoque na hora (antes da resposta do banco), para a tela não "piscar". */
  const definirQuantidadeLocal = useCallback((cidade_id: number, produto_id: number, sabor_id: number, quantidade: number) => {
    setBase((b) => {
      if (!b) return b;
      const existe = b.estoque.some((x) => x.cidade_id === cidade_id && x.sabor_id === sabor_id);
      return {
        ...b,
        estoque: existe
          ? b.estoque.map((x) => (x.cidade_id === cidade_id && x.sabor_id === sabor_id ? { ...x, quantidade } : x))
          : [...b.estoque, { id: -Date.now(), cidade_id, produto_id, sabor_id, quantidade }],
      };
    });
  }, []);

  return { base, erro, atualizando, recarregar, definirQuantidadeLocal };
}

/** Mapas de consulta rápida por id. */
export function useIndices(base: Base | null) {
  return useMemo(() => {
    const cidade = new Map(base?.cidades.map((c) => [c.id, c]));
    const produto = new Map(base?.produtos.map((p) => [p.id, p]));
    const sabor = new Map(base?.sabores.map((s) => [s.id, s]));
    const saboresDoProduto = new Map<number, Sabor[]>();
    for (const s of base?.sabores ?? []) saboresDoProduto.set(s.produto_id, [...(saboresDoProduto.get(s.produto_id) ?? []), s]);
    const precosDoProduto = new Map<number, PrecoCidade[]>();
    for (const pp of base?.precos ?? []) precosDoProduto.set(pp.produto_id, [...(precosDoProduto.get(pp.produto_id) ?? []), pp]);
    const qtd = new Map<string, number>();
    for (const e of base?.estoque ?? []) qtd.set(`${e.cidade_id}:${e.sabor_id}`, e.quantidade);
    return { cidade, produto, sabor, saboresDoProduto, precosDoProduto, qtd };
  }, [base]);
}
export type Indices = ReturnType<typeof useIndices>;

// ---------- Período das vendas ----------
export type Periodo = 'hoje' | 'ontem' | '7d' | '30d' | 'mes';
export const PERIODOS: { valor: Periodo; rotulo: string }[] = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: 'ontem', rotulo: 'Ontem' },
  { valor: '7d', rotulo: '7 dias' },
  { valor: '30d', rotulo: '30 dias' },
  { valor: 'mes', rotulo: 'Este mês' },
];

export function intervalo(p: Periodo): { inicio: Date; fim: Date; dias: number } {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const amanha = new Date(hoje); amanha.setDate(amanha.getDate() + 1);
  const menos = (n: number) => { const d = new Date(hoje); d.setDate(d.getDate() - n); return d; };
  if (p === 'hoje') return { inicio: hoje, fim: amanha, dias: 1 };
  if (p === 'ontem') return { inicio: menos(1), fim: hoje, dias: 1 };
  if (p === '7d') return { inicio: menos(6), fim: amanha, dias: 7 };
  if (p === '30d') return { inicio: menos(29), fim: amanha, dias: 30 };
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  return { inicio: inicioMes, fim: amanha, dias: hoje.getDate() };
}

/** Vendas do período (busca em páginas de 1000, o limite do Supabase). */
export function useVendas(ativo: boolean, periodo: Periodo) {
  const [vendas, setVendas] = useState<Venda[] | null>(null);
  const [erro, setErro] = useState('');

  const recarregar = useCallback(async () => {
    const { inicio, fim } = intervalo(periodo);
    const todas: Venda[] = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await supabase
        .from('vendas')
        .select('id, quantidade, valor_total, metodo_pagamento, vendedor_nome, vendedor_id, created_at, cidade_id, produto_id, sabor_id')
        .gte('created_at', inicio.toISOString())
        .lt('created_at', fim.toISOString())
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(de, de + 999);
      if (error) { setErro(error.message); return; }
      todas.push(...(data as Venda[]).map((v) => ({ ...v, valor_total: Number(v.valor_total) })));
      if (data.length < 1000) break;
    }
    setErro('');
    setVendas(todas);
  }, [periodo]);

  useEffect(() => {
    if (!ativo) return;
    setVendas(null);
    recarregar();
  }, [ativo, recarregar]);

  return { vendas, erro, recarregar };
}

/** Itens gravados na mesma venda (mesmo instante, vendedor e cidade) formam um pedido. */
export type Pedido = { chave: string; created_at: string; vendedor_nome: string; cidade_id: number; metodo_pagamento: string; itens: Venda[]; total: number; unidades: number };

export function agruparPedidos(vendas: Venda[]): Pedido[] {
  const mapa = new Map<string, Pedido>();
  for (const v of vendas) {
    const chave = `${v.created_at}|${v.vendedor_id ?? v.vendedor_nome}|${v.cidade_id}`;
    let p = mapa.get(chave);
    if (!p) {
      p = { chave, created_at: v.created_at, vendedor_nome: v.vendedor_nome, cidade_id: v.cidade_id, metodo_pagamento: v.metodo_pagamento, itens: [], total: 0, unidades: 0 };
      mapa.set(chave, p);
    }
    p.itens.push(v);
    p.total += v.valor_total * v.quantidade;
    p.unidades += v.quantidade;
  }
  return [...mapa.values()];
}

export const faturamento = (vendas: Venda[]) => vendas.reduce((s, v) => s + v.valor_total * v.quantidade, 0);
