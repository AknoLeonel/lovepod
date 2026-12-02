"use client";

import { useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatBRL, parsePreco } from '@/lib/format';
import { Botao, Campo, Icone, classeInput, mensagemErro, usePainel } from '@/components/painel/ui';
import type { Base, Indices } from './dados';

type Props = { base: Base; ind: Indices; onMudou: () => void };

type Linha = { produto: string; preco: number | null; sabor: string; quantidade: number };
type Leitura = { linhas: Linha[]; ignoradas: string[] };

/**
 * Lê a lista do fornecedor no formato do WhatsApp:
 *   Ignite V80 ✅ R$ 95,00
 *   10 - Grape Ice
 *   5 – Menta
 */
export function lerLista(texto: string): Leitura {
  const linhas: Linha[] = [];
  const ignoradas: string[] = [];
  let produto = '';
  let preco: number | null = null;
  for (const bruta of texto.split('\n')) {
    const t = bruta.trim();
    if (!t) continue;
    if (t.includes('✅')) {
      const partes = t.split('✅');
      produto = partes[0].trim();
      const m = t.match(/R\$\s*:?\s*([\d.,]+)/i) || partes.slice(1).join(' ').match(/(\d[\d.,]*)/);
      preco = m ? parsePreco(m[1]) : null;
      if (!produto) ignoradas.push(t);
      continue;
    }
    const s = t.match(/^(\d+)\s*[-–—x]\s*(.+)$/i);
    if (s && produto) {
      const quantidade = parseInt(s[1], 10);
      if (quantidade > 0) { linhas.push({ produto, preco, sabor: s[2].trim(), quantidade }); continue; }
    }
    ignoradas.push(t);
  }
  return { linhas, ignoradas };
}

export function AbaImportar({ base, ind, onMudou }: Props) {
  const { avisar, confirmar } = usePainel();
  const [cidadeId, setCidadeId] = useState('');
  const [texto, setTexto] = useState('');
  const [precosNovos, setPrecosNovos] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const leitura = useMemo(() => lerLista(texto), [texto]);

  // Agrupa por produto para a prévia, marcando o que é novo
  const grupos = useMemo(() => {
    const porNome = new Map(base.produtos.map((p) => [p.nome.toLowerCase(), p]));
    const mapa = new Map<string, { nome: string; existente: boolean; precoLista: number | null; itens: (Linha & { novo: boolean })[] }>();
    for (const l of leitura.linhas) {
      const chave = l.produto.toLowerCase();
      const existente = porNome.get(chave);
      let g = mapa.get(chave);
      if (!g) { g = { nome: l.produto, existente: !!existente, precoLista: l.preco, itens: [] }; mapa.set(chave, g); }
      const saborNovo = !existente || !(ind.saboresDoProduto.get(existente.id) ?? []).some((s) => s.nome.toLowerCase() === l.sabor.toLowerCase());
      g.itens.push({ ...l, novo: saborNovo });
    }
    return [...mapa.values()];
  }, [leitura, base.produtos, ind]);

  const precoDe = (g: (typeof grupos)[number]) => {
    const digitado = precosNovos[g.nome.toLowerCase()];
    return digitado !== undefined && digitado.trim() !== '' ? parsePreco(digitado) : g.precoLista;
  };
  const faltaPreco = grupos.filter((g) => !g.existente && !(precoDe(g) && precoDe(g)! > 0));
  const totalUn = leitura.linhas.reduce((s, l) => s + l.quantidade, 0);
  const cidade = ind.cidade.get(Number(cidadeId));

  async function importar() {
    if (!cidade) return avisar('Escolha a cidade onde o lote chegou.', 'erro');
    if (faltaPreco.length) return avisar(`Informe o preço de: ${faltaPreco.map((g) => g.nome).join(', ')}.`, 'erro');
    const ok = await confirmar({
      titulo: `Lançar ${totalUn} unidades em ${cidade.nome}?`,
      texto: 'Tudo é gravado de uma vez: se der erro, nada muda e você pode tentar de novo sem duplicar.',
      acao: 'Importar',
    });
    if (!ok) return;
    setEnviando(true);
    const itens = grupos.flatMap((g) => g.itens.map((i) => ({ produto: g.nome, preco: g.existente ? null : precoDe(g), sabor: i.sabor, quantidade: i.quantidade })));
    const { error } = await supabase.rpc('importar_lote', { p_cidade_id: cidade.id, p_itens: itens });
    setEnviando(false);
    if (error) return avisar('Nada foi importado. ' + mensagemErro(error), 'erro');
    avisar(`${totalUn} unidades lançadas em ${cidade.nome}.`);
    setTexto('');
    setPrecosNovos({});
    onMudou();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="rounded-3xl bg-white p-4 ring-1 ring-black/5 space-y-4">
          <Campo rotulo="1. Cidade onde o lote chegou">
            {(id) => (
              <select id={id} value={cidadeId} onChange={(e) => setCidadeId(e.target.value)} className={classeInput}>
                <option value="">Escolha a cidade</option>
                {base.cidades.map((c) => <option key={c.id} value={c.id}>{c.nome}{!c.ativa ? ' (oculta)' : ''}</option>)}
              </select>
            )}
          </Campo>
          <Campo rotulo="2. Cole a lista do fornecedor" ajuda="Uma linha com o pod e ✅ (e o preço), depois uma linha por sabor: “10 - Grape Ice”.">
            {(id) => (
              <textarea id={id} rows={10} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'Ignite V80 ✅ R$ 95,00\n10 - Grape Ice\n5 - Menta'} className={`${classeInput} py-3 font-mono text-sm`} />
            )}
          </Campo>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-end justify-between">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-zinc-500">3. Confira antes de lançar</h3>
          {totalUn > 0 && <span className="text-sm font-extrabold">{totalUn} un.</span>}
        </div>
        {grupos.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-zinc-200 p-6 text-center text-sm text-zinc-500">A prévia aparece aqui enquanto você cola a lista.</div>
        ) : (
          grupos.map((g) => (
            <section key={g.nome} className="rounded-3xl bg-white p-4 ring-1 ring-black/5">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-extrabold">{g.nome}</h4>
                {g.existente
                  ? <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-extrabold text-zinc-600">já cadastrado</span>
                  : <span className="rounded-full bg-grape-soft px-2 py-0.5 text-[11px] font-extrabold text-grape">pod novo</span>}
                {!g.existente && (
                  <label className="ml-auto flex items-center gap-2 text-sm font-bold">
                    Preço
                    <input inputMode="decimal" placeholder="85,00" value={precosNovos[g.nome.toLowerCase()] ?? (g.precoLista ? String(g.precoLista).replace('.', ',') : '')} onChange={(e) => setPrecosNovos((x) => ({ ...x, [g.nome.toLowerCase()]: e.target.value }))}
                      aria-invalid={faltaPreco.includes(g)} className="w-24 min-h-9 rounded-xl border-2 border-zinc-200 px-2 text-right outline-none focus:border-grape aria-[invalid=true]:border-red-500" />
                  </label>
                )}
              </div>
              {!g.existente && precoDe(g) ? <p className="mt-1 text-xs text-zinc-500">Será criado a {formatBRL(precoDe(g))}.</p> : null}
              <ul className="mt-2 space-y-1">
                {g.itens.map((i, k) => (
                  <li key={k} className="flex items-center gap-2 text-sm">
                    <span className="w-10 font-extrabold tabular-nums text-emerald-700">+{i.quantidade}</span>
                    <span className="truncate font-bold">{i.sabor}</span>
                    {i.novo && <span className="rounded-full bg-tangerine-soft px-1.5 py-px text-[10px] font-extrabold text-orange-700">novo</span>}
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        {leitura.ignoradas.length > 0 && (
          <details className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
            <summary className="cursor-pointer font-bold"><Icone nome="alerta" className="mr-1 inline w-4 h-4" />{leitura.ignoradas.length} {leitura.ignoradas.length === 1 ? 'linha não foi entendida' : 'linhas não foram entendidas'}</summary>
            <ul className="mt-2 space-y-0.5 font-mono text-xs">{leitura.ignoradas.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </details>
        )}
        <Botao tamanho="lg" className="w-full" disabled={!grupos.length || !cidadeId} carregando={enviando} onClick={importar}>
          <Icone nome="importar" /> Lançar {totalUn || ''} unidades{cidade ? ` em ${cidade.nome}` : ''}
        </Botao>
      </div>
    </div>
  );
}
