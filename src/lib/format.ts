const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata um valor em reais (R$ 85,00). Valores nulos ou inválidos viram R$ 0,00. */
export function formatBRL(valor: number | null | undefined): string {
  return brl.format(Number.isFinite(valor) ? (valor as number) : 0);
}

/** Separa o preço para exibição grande: 1250.5 → { inteiro: "1.250", centavos: "50" }. */
export function precoPartes(valor: number | null | undefined): { inteiro: string; centavos: string } {
  const n = Number.isFinite(valor) ? Math.max(0, valor as number) : 0;
  const [inteiro, centavos] = n.toFixed(2).split('.');
  return { inteiro: Number(inteiro).toLocaleString('pt-BR'), centavos };
}

/** Lê "85,00", "R$ 1.250,50" ou "85.5" e devolve o número, ou null se não for um preço válido. */
export function parsePreco(texto: string | number): number | null {
  if (typeof texto === 'number') return Number.isFinite(texto) && texto >= 0 ? texto : null;
  let limpo = texto.replace(/[^\d.,]/g, '');
  if (!limpo) return null;
  // Com vírgula, o ponto é separador de milhar (1.250,50). Sem vírgula, o ponto é decimal (85.5).
  if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.');
  const valor = Number(limpo);
  return Number.isFinite(valor) && valor >= 0 ? valor : null;
}

/** Valor para preencher um campo de preço editável: 85 → "85,00". */
export function formatPrecoInput(valor: number | string | null | undefined): string {
  const n = Number(valor);
  return (Number.isFinite(n) ? n : 0).toFixed(2).replace('.', ',');
}

/** Escapa os curingas do LIKE/ILIKE para comparar o texto literalmente. */
export function escapeLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
}
