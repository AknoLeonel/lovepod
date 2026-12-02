"use client";

import { useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Botao, Campo, Folha, Icone, Segmentado, Stepper, Vazio, classeInput, mensagemErro, usePainel } from '@/components/painel/ui';
import type { Base, Indices, Produto, Sabor } from './dados';

type Props = {
  base: Base;
  ind: Indices;
  onMudou: () => void;
  definirQuantidadeLocal: (cidade: number, produto: number, sabor: number, qtd: number) => void;
  irParaImportar: () => void;
};

type Selecionado = { produto: Produto; sabor: Sabor };

function corQtd(q: number) {
  if (q <= 0) return 'bg-red-50 text-red-600';
  if (q <= 2) return 'bg-tangerine-soft text-orange-700';
  return 'bg-emerald-50 text-emerald-700';
}

export function AbaEstoque({ base, ind, onMudou, definirQuantidadeLocal, irParaImportar }: Props) {
  const { avisar, confirmar } = usePainel();
  const [cidadeEscolhida, setCidadeId] = useState<number>(() => base.cidades.find((c) => c.ativa)?.id ?? base.cidades[0]?.id ?? 0);
  const [busca, setBusca] = useState('');
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [pendentes, setPendentes] = useState<Set<number>>(new Set());
  const [sel, setSel] = useState<Selecionado | null>(null);
  const [novaEntrada, setNovaEntrada] = useState(false);

  // A cidade escolhida pode ter sido apagada: cai para a primeira da lista
  const cidadeId = base.cidades.some((c) => c.id === cidadeEscolhida) ? cidadeEscolhida : base.cidades[0]?.id ?? 0;

  const qtd = (saborId: number) => ind.qtd.get(`${cidadeId}:${saborId}`) ?? 0;
  const temLinha = (saborId: number) => ind.qtd.has(`${cidadeId}:${saborId}`);

  const grupos = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return base.produtos
      .map((produto) => {
        let sabores = (ind.saboresDoProduto.get(produto.id) ?? []).filter((s) => mostrarTodos || ind.qtd.has(`${cidadeId}:${s.id}`));
        if (termo && !produto.nome.toLowerCase().includes(termo)) sabores = sabores.filter((s) => s.nome.toLowerCase().includes(termo));
        return { produto, sabores, total: sabores.reduce((s, x) => s + (ind.qtd.get(`${cidadeId}:${x.id}`) ?? 0), 0) };
      })
      .filter((g) => g.sabores.length > 0);
  }, [base.produtos, ind, cidadeId, busca, mostrarTodos]);

  const totalCidade = base.estoque.filter((e) => e.cidade_id === cidadeId).reduce((s, e) => s + e.quantidade, 0);

  async function ajustar(produto: Produto, sabor: Sabor, delta: number) {
    const atual = qtd(sabor.id);
    if (atual + delta < 0) return;
    setPendentes((p) => new Set(p).add(sabor.id));
    definirQuantidadeLocal(cidadeId, produto.id, sabor.id, atual + delta);
    const { data, error } = await supabase.rpc('ajustar_estoque', { p_cidade_id: cidadeId, p_produto_id: produto.id, p_sabor_id: sabor.id, p_delta: delta });
    setPendentes((p) => { const n = new Set(p); n.delete(sabor.id); return n; });
    if (error) {
      definirQuantidadeLocal(cidadeId, produto.id, sabor.id, atual);
      avisar(mensagemErro(error), 'erro');
      return false;
    }
    if (typeof data === 'number') definirQuantidadeLocal(cidadeId, produto.id, sabor.id, data);
    return true;
  }

  const cidade = ind.cidade.get(cidadeId);

  return (
    <div className="space-y-4">
      {base.cidades.length === 0 ? <Vazio titulo="Cadastre uma cidade primeiro." /> : (
        <>
          <Segmentado
            rotulo="Cidade"
            opcoes={base.cidades.map((c) => ({ valor: String(c.id), rotulo: c.ativa ? c.nome : `${c.nome} (oculta)` }))}
            valor={String(cidadeId)}
            onChange={(v) => setCidadeId(Number(v))}
            className="-mx-4 px-4 sm:mx-0 sm:px-0"
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-0 flex-1 basis-56">
              <span className="sr-only">Buscar produto ou sabor</span>
              <Icone nome="busca" className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
              <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar produto ou sabor" className="w-full min-h-11 rounded-2xl bg-white pl-11 pr-4 ring-1 ring-zinc-200 outline-none focus:ring-2 focus:ring-grape" />
            </label>
            <Botao tamanho="md" onClick={() => setNovaEntrada(true)}><Icone nome="mais_sinal" className="w-4 h-4" /> Entrada</Botao>
            <Botao variante="claro" onClick={irParaImportar}><Icone nome="importar" className="w-4 h-4" /> Lista</Botao>
          </div>

          <div className="flex items-center justify-between text-sm">
            <p className="font-bold text-zinc-500"><b className="text-ink">{totalCidade}</b> unidades em {cidade?.nome}</p>
            <label className="flex items-center gap-2 font-bold text-zinc-600">
              <input type="checkbox" checked={mostrarTodos} onChange={(e) => setMostrarTodos(e.target.checked)} className="h-5 w-5 accent-grape" />
              Mostrar zerados
            </label>
          </div>

          {grupos.length === 0 ? (
            <Vazio
              titulo={busca ? 'Nada encontrado' : `Sem estoque em ${cidade?.nome}`}
              texto={busca ? undefined : 'Lance uma entrada ou importe a lista do fornecedor.'}
              acao={!busca && <Botao onClick={() => setNovaEntrada(true)}>Lançar entrada</Botao>}
            />
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {grupos.map(({ produto, sabores, total }) => (
                <section key={produto.id} className="rounded-3xl bg-white p-4 ring-1 ring-black/5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="truncate text-lg font-extrabold">{produto.nome}</h3>
                    <span className="shrink-0 text-sm font-extrabold text-zinc-500 tabular-nums">{total} un.</span>
                  </div>
                  <ul className="mt-2 divide-y divide-zinc-100">
                    {sabores.map((s) => {
                      const q = qtd(s.id);
                      return (
                        <li key={s.id} className="flex items-center gap-2 py-2">
                          <button type="button" onClick={() => setSel({ produto, sabor: s })} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 text-left hover:text-grape">
                            <span className={`grid min-w-9 h-9 shrink-0 place-items-center rounded-xl px-1 text-sm font-extrabold tabular-nums ${corQtd(q)}`}>{q}</span>
                            <span className={`truncate font-bold ${!temLinha(s.id) ? 'text-zinc-400' : ''}`}>{s.nome}</span>
                          </button>
                          {pendentes.has(s.id) && <span aria-label="Salvando" className="w-4 h-4 shrink-0 rounded-full border-2 border-grape border-t-transparent animate-spin" />}
                          <div role="group" aria-label={`Ajustar ${s.nome}`} className="flex shrink-0 gap-1.5">
                            <button type="button" onClick={() => ajustar(produto, s, -1)} disabled={q <= 0} aria-label={`Tirar 1 de ${s.nome}`} className="grid w-10 h-10 place-items-center rounded-full bg-zinc-100 text-ink hover:bg-red-50 hover:text-red-600 disabled:opacity-30 active:scale-90 transition">
                              <Icone nome="menos" className="w-4 h-4" />
                            </button>
                            <button type="button" onClick={() => ajustar(produto, s, +1)} aria-label={`Somar 1 a ${s.nome}`} className="grid w-10 h-10 place-items-center rounded-full bg-ink text-white hover:bg-grape active:scale-90 transition">
                              <Icone nome="mais_sinal" className="w-4 h-4" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <FolhaSabor
        key={sel?.sabor.id ?? 'nenhum'}
        sel={sel}
        cidadeNome={cidade?.nome ?? ''}
        quantidade={sel ? qtd(sel.sabor.id) : 0}
        onFechar={() => setSel(null)}
        onAjustar={async (delta) => { if (sel && (await ajustar(sel.produto, sel.sabor, delta))) avisar(`${sel.sabor.nome}: ${delta > 0 ? '+' : ''}${delta} un.`); }}
        onRenomear={async (nome) => {
          if (!sel) return;
          const { error } = await supabase.from('sabores').update({ nome }).eq('id', sel.sabor.id);
          if (error) return avisar(mensagemErro(error), 'erro');
          avisar('Nome do sabor atualizado.');
          setSel({ ...sel, sabor: { ...sel.sabor, nome } });
          onMudou();
        }}
        onExcluir={async () => {
          if (!sel) return;
          const ok = await confirmar({
            titulo: `Apagar o sabor ${sel.sabor.nome}?`,
            texto: <>Ele some de <b>todas as cidades</b>, junto com o estoque dele. Só funciona se ele nunca foi vendido. Se só acabou, prefira zerar o estoque.</>,
            acao: 'Apagar sabor',
            perigo: true,
          });
          if (!ok) return;
          const { error } = await supabase.rpc('excluir_sabor', { p_sabor_id: sel.sabor.id });
          if (error) return avisar(mensagemErro(error), 'erro');
          avisar('Sabor apagado.');
          setSel(null);
          onMudou();
        }}
      />

      <FolhaEntrada
        key={novaEntrada ? `aberta-${cidadeId}` : 'fechada'}
        aberta={novaEntrada}
        onFechar={() => setNovaEntrada(false)}
        base={base}
        ind={ind}
        cidadeId={cidadeId}
        onSalvo={() => { setNovaEntrada(false); onMudou(); }}
      />
    </div>
  );
}

// ---------- Detalhe de um sabor numa cidade ----------
function FolhaSabor({
  sel, cidadeNome, quantidade, onFechar, onAjustar, onRenomear, onExcluir,
}: {
  sel: Selecionado | null; cidadeNome: string; quantidade: number; onFechar: () => void;
  onAjustar: (delta: number) => Promise<void>; onRenomear: (nome: string) => Promise<void>; onExcluir: () => Promise<void>;
}) {
  // Remontado (key) a cada sabor aberto: o estado começa limpo
  const [contagem, setContagem] = useState('');
  const [nome, setNome] = useState(sel?.sabor.nome ?? '');
  const [ocupado, setOcupado] = useState(false);

  const n = contagem.trim() === '' ? null : Number(contagem);
  const contagemValida = n !== null && Number.isInteger(n) && n >= 0;
  const rodar = async (f: () => Promise<void>) => { setOcupado(true); await f(); setOcupado(false); };

  return (
    <Folha aberta={!!sel} onFechar={onFechar} titulo={sel?.sabor.nome} subtitulo={sel && `${sel.produto.nome} · ${cidadeNome}`}>
      {sel && (
        <div className="space-y-6">
          <div className="flex flex-col items-center rounded-3xl bg-zinc-50 py-5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">Em estoque</p>
            <p className="text-5xl font-extrabold tabular-nums">{quantidade}</p>
            <div className="mt-4 grid w-full grid-cols-4 gap-2 px-4">
              {[-5, -1, +1, +5].map((d) => (
                <Botao key={d} variante={d > 0 ? 'escuro' : 'claro'} disabled={ocupado || quantidade + d < 0} onClick={() => rodar(() => onAjustar(d))}>{d > 0 ? `+${d}` : d}</Botao>
              ))}
            </div>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); if (contagemValida && n !== quantidade) rodar(async () => { await onAjustar(n! - quantidade); setContagem(''); }); }} className="space-y-2">
            <Campo rotulo="Corrigir contagem" ajuda="Contou as unidades na mão? Digite o total real que o sistema acerta a diferença.">
              {(id) => (
                <div className="flex gap-2">
                  <input id={id} inputMode="numeric" placeholder={String(quantidade)} value={contagem} onChange={(e) => setContagem(e.target.value.replace(/\D/g, ''))} className={classeInput} />
                  <Botao type="submit" disabled={!contagemValida || n === quantidade} carregando={ocupado}>Acertar</Botao>
                </div>
              )}
            </Campo>
          </form>

          <form onSubmit={(e) => { e.preventDefault(); if (nome.trim() && nome.trim() !== sel.sabor.nome) rodar(() => onRenomear(nome.trim())); }}>
            <Campo rotulo="Nome do sabor" ajuda="Muda em todas as cidades.">
              {(id) => (
                <div className="flex gap-2">
                  <input id={id} value={nome} onChange={(e) => setNome(e.target.value)} className={classeInput} />
                  <Botao type="submit" variante="claro" disabled={!nome.trim() || nome.trim() === sel.sabor.nome}>Salvar</Botao>
                </div>
              )}
            </Campo>
          </form>

          <Botao variante="perigo" className="w-full" disabled={ocupado} onClick={() => rodar(onExcluir)}>
            <Icone nome="lixo" className="w-4 h-4" /> Apagar este sabor
          </Botao>
        </div>
      )}
    </Folha>
  );
}

// ---------- Nova entrada (inclui criar sabor novo) ----------
function FolhaEntrada({ aberta, onFechar, base, ind, cidadeId, onSalvo }: {
  aberta: boolean; onFechar: () => void; base: Base; ind: Indices; cidadeId: number; onSalvo: () => void;
}) {
  const { avisar } = usePainel();
  // Remontado (key) a cada abertura: o formulário começa limpo na cidade da tela
  const [cidade, setCidade] = useState(cidadeId);
  const [produtoId, setProdutoId] = useState('');
  const [saborId, setSaborId] = useState('');
  const [saborNovo, setSaborNovo] = useState('');
  const [quantidade, setQuantidade] = useState(1);
  const [salvando, setSalvando] = useState(false);

  const sabores = produtoId ? ind.saboresDoProduto.get(Number(produtoId)) ?? [] : [];
  const criando = saborId === 'novo';
  const valido = cidade && produtoId && (criando ? saborNovo.trim() : saborId) && quantidade > 0;

  async function salvar() {
    if (!valido) return;
    setSalvando(true);
    let sid = Number(saborId);
    if (criando) {
      const nome = saborNovo.trim();
      const existente = sabores.find((s) => s.nome.toLowerCase() === nome.toLowerCase());
      if (existente) sid = existente.id;
      else {
        const { data, error } = await supabase.from('sabores').insert([{ produto_id: Number(produtoId), nome }]).select('id').single();
        if (error) { setSalvando(false); return avisar(mensagemErro(error), 'erro'); }
        sid = data.id;
      }
    }
    const { error } = await supabase.rpc('ajustar_estoque', { p_cidade_id: cidade, p_produto_id: Number(produtoId), p_sabor_id: sid, p_delta: quantidade });
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), 'erro');
    avisar(`+${quantidade} un. lançadas.`);
    onSalvo();
  }

  return (
    <Folha
      aberta={aberta}
      onFechar={onFechar}
      titulo="Nova entrada"
      subtitulo="Some unidades que chegaram ao estoque."
      rodape={<Botao tamanho="lg" className="w-full" disabled={!valido} carregando={salvando} onClick={salvar}>Lançar +{quantidade || 0} un.</Botao>}
    >
      <div className="space-y-4">
        <Campo rotulo="Cidade">
          {(id) => (
            <select id={id} value={cidade} onChange={(e) => setCidade(Number(e.target.value))} className={classeInput}>
              {base.cidades.map((c) => <option key={c.id} value={c.id}>{c.nome}{!c.ativa ? ' (oculta)' : ''}</option>)}
            </select>
          )}
        </Campo>
        <Campo rotulo="Produto">
          {(id) => (
            <select id={id} value={produtoId} onChange={(e) => { setProdutoId(e.target.value); setSaborId(''); }} className={classeInput}>
              <option value="">Escolha o pod</option>
              {base.produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          )}
        </Campo>
        {produtoId && (
          <Campo rotulo="Sabor">
            {(id) => (
              <select id={id} value={saborId} onChange={(e) => setSaborId(e.target.value)} className={classeInput}>
                <option value="">Escolha o sabor</option>
                {sabores.map((s) => <option key={s.id} value={s.id}>{s.nome} ({ind.qtd.get(`${cidade}:${s.id}`) ?? 0} em estoque)</option>)}
                <option value="novo">+ Sabor novo...</option>
              </select>
            )}
          </Campo>
        )}
        {criando && (
          <Campo rotulo="Nome do sabor novo">
            {(id) => <input id={id} autoFocus value={saborNovo} onChange={(e) => setSaborNovo(e.target.value)} placeholder="Ex: Mint Ice" className={classeInput} />}
          </Campo>
        )}
        <div className="flex items-center justify-between rounded-2xl bg-zinc-50 p-3">
          <span className="font-bold">Quantidade</span>
          <div className="flex items-center gap-2">
            {[5, 10].map((n) => <button key={n} type="button" onClick={() => setQuantidade((q) => q + n)} className="min-h-9 rounded-full bg-white px-3 text-xs font-extrabold ring-1 ring-zinc-200">+{n}</button>)}
            <Stepper rotulo="Quantidade" valor={quantidade} onMenos={() => setQuantidade((q) => Math.max(1, q - 1))} onMais={() => setQuantidade((q) => q + 1)} desativarMenos={quantidade <= 1} />
          </div>
        </div>
      </div>
    </Folha>
  );
}
