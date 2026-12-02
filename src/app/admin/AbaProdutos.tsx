"use client";

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatBRL, formatPrecoInput, parsePreco } from '@/lib/format';
import { Botao, Campo, Folha, Icone, Vazio, classeInput, mensagemErro, usePainel } from '@/components/painel/ui';
import type { Base, Indices, Produto } from './dados';

type Props = { base: Base; ind: Indices; onMudou: () => void };

export function AbaProdutos({ base, ind, onMudou }: Props) {
  const [busca, setBusca] = useState('');
  const [editando, setEditando] = useState<Produto | 'novo' | null>(null);

  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return t ? base.produtos.filter((p) => p.nome.toLowerCase().includes(t)) : base.produtos;
  }, [base.produtos, busca]);

  const unidades = (produtoId: number) => base.estoque.filter((e) => e.produto_id === produtoId).reduce((s, e) => s + e.quantidade, 0);

  // Mantém a folha aberta com os dados mais novos depois de salvar algo
  const produtoAberto = editando && editando !== 'novo' ? base.produtos.find((p) => p.id === editando.id) ?? null : null;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Buscar pod</span>
          <Icone nome="busca" className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pod" className="w-full min-h-11 rounded-2xl bg-white pl-11 pr-4 ring-1 ring-zinc-200 outline-none focus:ring-2 focus:ring-grape" />
        </label>
        <Botao onClick={() => setEditando('novo')}><Icone nome="mais_sinal" className="w-4 h-4" /> Novo pod</Botao>
      </div>

      {lista.length === 0 ? (
        <Vazio titulo={busca ? 'Nenhum pod encontrado' : 'Nenhum pod cadastrado'} acao={!busca && <Botao onClick={() => setEditando('novo')}>Cadastrar o primeiro</Botao>} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map((p) => {
            const proprios = ind.precosDoProduto.get(p.id) ?? [];
            const nSabores = ind.saboresDoProduto.get(p.id)?.length ?? 0;
            const un = unidades(p.id);
            return (
              <li key={p.id}>
                <button type="button" onClick={() => setEditando(p)} className="flex w-full items-center gap-3 rounded-3xl bg-white p-3 text-left ring-1 ring-black/5 hover:ring-grape/30 active:scale-[0.99] transition">
                  <div className="relative grid w-16 h-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-grape-soft">
                    {p.imagem_url
                      // eslint-disable-next-line @next/next/no-img-element -- URL cadastrada pelo admin
                      ? <img src={p.imagem_url} alt="" className="h-full w-full object-contain p-1" />
                      : <Icone nome="imagem" className="w-6 h-6 text-grape/50" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold leading-tight">{p.nome}</p>
                    <p className="truncate text-xs text-zinc-500">{nSabores} {nSabores === 1 ? 'sabor' : 'sabores'} · {un} un. em estoque</p>
                    {proprios.length > 0 && <p className="mt-0.5 text-xs font-bold text-orange-700">Preço próprio em {proprios.length} {proprios.length === 1 ? 'cidade' : 'cidades'}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-extrabold tabular-nums">{formatBRL(p.preco)}</p>
                    {p.preco <= 0 && <p className="text-[11px] font-extrabold text-red-600">sem preço!</p>}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <FolhaProduto
        produto={editando === 'novo' ? 'novo' : produtoAberto}
        base={base}
        ind={ind}
        onFechar={() => setEditando(null)}
        onMudou={onMudou}
        onCriado={(p) => setEditando(p)}
      />
    </div>
  );
}

function FolhaProduto({ produto, base, ind, onFechar, onMudou, onCriado }: {
  produto: Produto | 'novo' | null; base: Base; ind: Indices; onFechar: () => void; onMudou: () => void; onCriado: (p: Produto) => void;
}) {
  const { avisar, confirmar } = usePainel();
  const novo = produto === 'novo';
  const p = novo ? null : produto;
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [preco, setPreco] = useState('');
  const [imagem, setImagem] = useState('');
  const [precosCidade, setPrecosCidade] = useState<Record<number, string>>({});
  const [novoSabor, setNovoSabor] = useState('');
  const [renomeando, setRenomeando] = useState<{ id: number; nome: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  const idAberto = novo ? 'novo' : p?.id;
  useEffect(() => {
    if (!idAberto) return;
    setNome(p?.nome ?? '');
    setDescricao(p?.descricao ?? '');
    setPreco(p ? formatPrecoInput(p.preco) : '');
    setImagem(p?.imagem_url ?? '');
    const atuais: Record<number, string> = {};
    for (const pp of (p && ind.precosDoProduto.get(p.id)) || []) atuais[pp.cidade_id] = formatPrecoInput(pp.preco);
    setPrecosCidade(atuais);
    setNovoSabor('');
    setRenomeando(null);
    // Só ao abrir outro produto: não sobrescreve o que está sendo digitado
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idAberto]);

  const precoNum = parsePreco(preco);
  const precoInvalido = preco.trim() !== '' && (precoNum === null || precoNum <= 0);
  const sabores = p ? ind.saboresDoProduto.get(p.id) ?? [] : [];

  async function salvar() {
    if (!nome.trim()) return avisar('Dê um nome ao pod.', 'erro');
    if (precoNum === null || precoNum <= 0) return avisar('Informe um preço maior que zero (ex: 85,00).', 'erro');
    // Valida tudo antes de gravar qualquer coisa
    const porCidade: { cidade_id: number; preco: number }[] = [];
    const semPreco: number[] = [];
    for (const c of base.cidades) {
      const t = (precosCidade[c.id] ?? '').trim();
      if (!t) { semPreco.push(c.id); continue; }
      const v = parsePreco(t);
      if (v === null || v <= 0) return avisar(`Preço inválido em ${c.nome}. Use 85,00 ou deixe em branco.`, 'erro');
      porCidade.push({ cidade_id: c.id, preco: v });
    }

    setSalvando(true);
    let id = p?.id;
    const dados = { nome: nome.trim(), descricao: descricao.trim() || null, preco: precoNum, imagem_url: imagem.trim() || null };
    if (novo) {
      const { data, error } = await supabase.from('produtos').insert([dados]).select('id, nome, descricao, preco, imagem_url').single();
      if (error) { setSalvando(false); return avisar(mensagemErro(error), 'erro'); }
      id = data.id;
      onCriado({ ...data, preco: Number(data.preco) });
    } else {
      const { error } = await supabase.from('produtos').update(dados).eq('id', id!);
      if (error) { setSalvando(false); return avisar('Nada foi salvo. ' + mensagemErro(error), 'erro'); }
    }

    const comPreco = porCidade.map((x) => ({ ...x, produto_id: id! }));
    if (comPreco.length) {
      const { error } = await supabase.from('produto_precos').upsert(comPreco, { onConflict: 'produto_id,cidade_id' });
      if (error) { setSalvando(false); onMudou(); return avisar('Os preços por cidade não foram salvos. ' + mensagemErro(error), 'erro'); }
    }
    if (semPreco.length && !novo) {
      const { error } = await supabase.from('produto_precos').delete().eq('produto_id', id!).in('cidade_id', semPreco);
      if (error) { setSalvando(false); onMudou(); return avisar('Alguns preços por cidade apagados continuam valendo. ' + mensagemErro(error), 'erro'); }
    }
    setSalvando(false);
    avisar(novo ? 'Pod criado. Agora cadastre os sabores.' : 'Pod salvo.');
    onMudou();
    if (!novo) onFechar();
  }

  async function adicionarSabor(e: React.FormEvent) {
    e.preventDefault();
    const n = novoSabor.trim();
    if (!p || !n) return;
    if (sabores.some((s) => s.nome.toLowerCase() === n.toLowerCase())) return avisar(`${n} já existe neste pod.`, 'erro');
    const { error } = await supabase.from('sabores').insert([{ produto_id: p.id, nome: n }]);
    if (error) return avisar(mensagemErro(error), 'erro');
    setNovoSabor('');
    avisar(`Sabor ${n} adicionado.`);
    onMudou();
  }

  async function salvarNomeSabor() {
    if (!renomeando?.nome.trim()) return;
    const { error } = await supabase.from('sabores').update({ nome: renomeando.nome.trim() }).eq('id', renomeando.id);
    if (error) return avisar(mensagemErro(error), 'erro');
    setRenomeando(null);
    onMudou();
  }

  async function apagarSabor(id: number, nomeSabor: string) {
    const ok = await confirmar({ titulo: `Apagar ${nomeSabor}?`, texto: 'Some de todas as cidades junto com o estoque. Só funciona se nunca foi vendido.', acao: 'Apagar', perigo: true });
    if (!ok) return;
    const { error } = await supabase.rpc('excluir_sabor', { p_sabor_id: id });
    if (error) return avisar(mensagemErro(error), 'erro');
    avisar('Sabor apagado.');
    onMudou();
  }

  async function apagarProduto() {
    if (!p) return;
    const ok = await confirmar({
      titulo: `Apagar ${p.nome}?`,
      texto: sabores.length ? 'Apague os sabores dele antes. Pods que já foram vendidos não podem ser apagados.' : 'Isso não pode ser desfeito.',
      acao: 'Apagar pod',
      perigo: true,
    });
    if (!ok) return;
    const { error } = await supabase.from('produtos').delete().eq('id', p.id);
    if (error) return avisar('Não foi possível apagar: ainda tem sabores, estoque ou vendas ligados a este pod.', 'erro');
    avisar('Pod apagado.');
    onFechar();
    onMudou();
  }

  return (
    <Folha
      aberta={!!produto}
      onFechar={onFechar}
      titulo={novo ? 'Novo pod' : p?.nome}
      rodape={<Botao tamanho="lg" className="w-full" carregando={salvando} onClick={salvar}>{novo ? 'Criar pod' : 'Salvar alterações'}</Botao>}
    >
      {produto && (
        <div className="space-y-6">
          <div className="flex gap-3">
            <div className="grid w-24 h-24 shrink-0 place-items-center overflow-hidden rounded-3xl bg-grape-soft">
              {imagem.trim()
                // eslint-disable-next-line @next/next/no-img-element -- pré-visualização da URL digitada
                ? <img src={imagem.trim()} alt="Pré-visualização" className="h-full w-full object-contain p-1.5" />
                : <Icone nome="imagem" className="w-8 h-8 text-grape/40" />}
            </div>
            <div className="min-w-0 flex-1">
              <Campo rotulo="Foto (link da imagem)" ajuda="De preferência PNG com fundo transparente.">
                {(id) => <input id={id} type="url" inputMode="url" value={imagem} onChange={(e) => setImagem(e.target.value)} placeholder="https://..." className={classeInput} />}
              </Campo>
            </div>
          </div>

          <Campo rotulo="Nome">{(id) => <input id={id} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Ignite V80" className={classeInput} />}</Campo>
          <Campo rotulo="Descrição" ajuda="Aparece na loja, embaixo do nome.">{(id) => <input id={id} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex: 8.000 puffs" className={classeInput} />}</Campo>
          <Campo rotulo="Preço padrão (R$)" ajuda="Vale em todas as cidades sem preço próprio." erro={precoInvalido ? 'Use o formato 85,00.' : undefined}>
            {(id) => <input id={id} inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="85,00" aria-invalid={precoInvalido} className={classeInput} />}
          </Campo>

          {base.cidades.length > 0 && (
            <fieldset className="rounded-3xl bg-zinc-50 p-4">
              <legend className="sr-only">Preço por cidade</legend>
              <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">Preço por cidade</p>
              <p className="mt-0.5 text-xs text-zinc-500">Em branco = usa o preço padrão.</p>
              <div className="mt-3 space-y-2">
                {base.cidades.map((c) => {
                  const t = precosCidade[c.id] ?? '';
                  const inv = t.trim() !== '' && !(parsePreco(t) ?? 0);
                  return (
                    <div key={c.id} className="flex items-center gap-3">
                      <label htmlFor={`pc-${c.id}`} className={`min-w-0 flex-1 truncate font-bold ${c.ativa ? '' : 'text-zinc-400'}`}>{c.nome}{!c.ativa && ' (oculta)'}</label>
                      <input id={`pc-${c.id}`} inputMode="decimal" value={t} placeholder={preco || 'padrão'} aria-invalid={inv} onChange={(e) => setPrecosCidade((x) => ({ ...x, [c.id]: e.target.value }))}
                        className={`w-28 min-h-11 rounded-xl border-2 bg-white px-3 text-right font-bold outline-none focus:border-grape aria-[invalid=true]:border-red-500 ${t.trim() ? 'border-tangerine/60' : 'border-zinc-200'}`} />
                    </div>
                  );
                })}
              </div>
            </fieldset>
          )}

          {!novo && p && (
            <section>
              <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">Sabores ({sabores.length})</p>
              <ul className="mt-2 divide-y divide-zinc-100 rounded-2xl ring-1 ring-zinc-200">
                {sabores.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 px-3 py-2">
                    {renomeando?.id === s.id ? (
                      <form onSubmit={(e) => { e.preventDefault(); salvarNomeSabor(); }} className="flex flex-1 gap-2">
                        <input autoFocus aria-label="Novo nome" value={renomeando.nome} onChange={(e) => setRenomeando({ id: s.id, nome: e.target.value })} className="min-h-10 flex-1 rounded-xl border-2 border-grape px-3 outline-none" />
                        <Botao type="submit" tamanho="sm">OK</Botao>
                        <Botao variante="fantasma" tamanho="sm" onClick={() => setRenomeando(null)}>Cancelar</Botao>
                      </form>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 truncate font-bold">{s.nome}</span>
                        <span className="text-xs font-bold text-zinc-400 tabular-nums">{base.estoque.filter((e) => e.sabor_id === s.id).reduce((a, e) => a + e.quantidade, 0)} un.</span>
                        <button type="button" onClick={() => setRenomeando({ id: s.id, nome: s.nome })} aria-label={`Renomear ${s.nome}`} className="grid w-9 h-9 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100"><Icone nome="lapis" className="w-4 h-4" /></button>
                        <button type="button" onClick={() => apagarSabor(s.id, s.nome)} aria-label={`Apagar ${s.nome}`} className="grid w-9 h-9 place-items-center rounded-full text-zinc-400 hover:bg-red-50 hover:text-red-600"><Icone nome="lixo" className="w-4 h-4" /></button>
                      </>
                    )}
                  </li>
                ))}
                <li className="px-3 py-2">
                  <form onSubmit={adicionarSabor} className="flex gap-2">
                    <input aria-label="Nome do sabor novo" value={novoSabor} onChange={(e) => setNovoSabor(e.target.value)} placeholder="+ Adicionar sabor" className="min-h-10 flex-1 rounded-xl bg-zinc-50 px-3 outline-none focus:ring-2 focus:ring-grape" />
                    <Botao type="submit" tamanho="sm" variante="escuro" disabled={!novoSabor.trim()}>Adicionar</Botao>
                  </form>
                </li>
              </ul>
            </section>
          )}

          {!novo && (
            <Botao variante="perigo" className="w-full" onClick={apagarProduto}><Icone nome="lixo" className="w-4 h-4" /> Apagar pod</Botao>
          )}
        </div>
      )}
    </Folha>
  );
}
