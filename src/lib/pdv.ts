/** Chave do localStorage com a última cidade em que o vendedor vendeu. */
export const CHAVE_ULTIMA_CIDADE = 'lovepod_pdv_cidade';

export const FORMAS_PAGAMENTO = ['Pix', 'Cartão', 'Dinheiro'] as const;
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number];

/** Classifica o texto gravado em vendas.metodo_pagamento. */
export function tipoPagamento(metodo: string | null | undefined): 'Pix' | 'Cartão' | 'Dinheiro' | 'Dividido' | 'Outro' {
  const m = (metodo ?? '').trim();
  if (m.startsWith('Div')) return 'Dividido';
  if (m.startsWith('Pix')) return 'Pix';
  if (m.startsWith('Cart')) return 'Cartão';
  if (m.startsWith('Dinheiro')) return 'Dinheiro';
  return 'Outro';
}

export const COR_PAGAMENTO: Record<ReturnType<typeof tipoPagamento>, string> = {
  Pix: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  'Cartão': 'bg-violet-50 text-violet-700 ring-violet-200',
  Dinheiro: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Dividido: 'bg-amber-50 text-amber-700 ring-amber-200',
  Outro: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
};
