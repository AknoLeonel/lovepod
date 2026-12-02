"use client";

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Botao, Campo, Folha, Icone, Vazio, classeInput, mensagemErro, usePainel } from '@/components/painel/ui';
import type { Base, Cidade, Indices } from './dados';

type Props = { base: Base; ind: Indices; onMudou: () => void };

export function AbaCidades({ base, ind, onMudou }: Props) {
  const { avisar, confirmar } = usePainel();
  const [editando, setEditando] = useState<{ id?: number; nome: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  const resumo = (c: Cidade) => {
    const linhas = base.estoque.filter((e) => e.cidade_id === c.id);
    return {
      unidades: linhas.reduce((s, e) => s + e.quantidade, 0),
      sabores: linhas.filter((e) => e.quantidade > 0).length,
      precos: base.precos.filter((p) => p.cidade_id === c.id).length,
    };
  };

  async function visibilidade(c: Cidade, ativa: boolean) {
    const { error } = await supabase.from('cidades').update({ ativa }).eq('id', c.id);
    if (error) return avisar(mensagemErro(error), 'erro');
    avisar(ativa ? `${c.nome} voltou para a loja e o PDV.` : `${c.nome} foi ocultada.`);
    onMudou();
  }

  async function salvar() {
    if (!editando) return;
    const nome = editando.nome.trim();
    if (!nome) return avisar('Digite o nome da cidade.', 'erro');
    const igual = base.cidades.find((c) => c.id !== editando.id && c.nome.toLowerCase() === nome.toLowerCase());
    if (igual?.ativa) return avisar(`Já existe uma cidade chamada ${igual.nome}.`, 'erro');
    if (igual && !editando.id) {
      const ok = await confirmar({ titulo: `${igual.nome} já existe`, texto: 'Ela está oculta. Quer reativar em vez de criar outra?', acao: 'Reativar' });
      if (ok) { await visibilidade(igual, true); setEditando(null); }
      return;
    }
    if (igual) return avisar(`Já existe uma cidade oculta chamada ${igual.nome}. Reative ela em vez de renomear esta.`, 'erro');

    setSalvando(true);
    const { error } = editando.id
      ? await supabase.from('cidades').update({ nome }).eq('id', editando.id)
      : await supabase.from('cidades').insert([{ nome }]);
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), 'erro');
    avisar(editando.id ? 'Nome atualizado.' : `${nome} criada. Lance o estoque dela na aba Estoque.`);
    setEditando(null);
    onMudou();
  }

  async function excluir(c: Cidade) {
    const { count, error } = await supabase.from('vendas').select('id', { count: 'exact', head: true }).eq('cidade_id', c.id);
    if (error) return avisar('Não foi possível conferir as vendas: ' + mensagemErro(error), 'erro');
    if ((count ?? 0) > 0) {
      if (!c.ativa) return avisar(`${c.nome} tem ${count} vendas no histórico e não pode ser apagada. Ela já está oculta.`, 'info');
      const ok = await confirmar({
        titulo: `Ocultar ${c.nome}?`,
        texto: <>Ela tem <b>{count} vendas</b> no histórico, então não pode ser apagada. Vamos <b>ocultar</b>: some da loja e do PDV, mas o caixa continua com as vendas. Dá para reativar depois.</>,
        acao: 'Ocultar',
      });
      if (ok) visibilidade(c, false);
      return;
    }
    const { unidades } = resumo(c);
    const ok = await confirmar({
      titulo: `Apagar ${c.nome}?`,
      texto: <>{unidades > 0 && <>O estoque dela (<b>{unidades} un.</b>) também será apagado. </>}Isso não pode ser desfeito.</>,
      acao: 'Apagar cidade',
      perigo: true,
    });
    if (!ok) return;
    const { error: e2 } = await supabase.from('cidades').delete().eq('id', c.id);
    if (e2) return avisar('Não foi possível apagar (pode ter entrado uma venda agora). Tente ocultar.', 'erro');
    avisar(`${c.nome} apagada.`);
    onMudou();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">Preço por cidade se ajusta em <b>Produtos</b>.</p>
        <Botao onClick={() => setEditando({ nome: '' })}><Icone nome="mais_sinal" className="w-4 h-4" /> Nova cidade</Botao>
      </div>

      {base.cidades.length === 0 ? <Vazio titulo="Nenhuma cidade cadastrada." /> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {base.cidades.map((c) => {
            const r = resumo(c);
            return (
              <li key={c.id} className={`rounded-3xl p-4 ${c.ativa ? 'bg-white ring-1 ring-black/5' : 'bg-zinc-50 ring-1 ring-dashed ring-zinc-300'}`}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className={`text-xl font-extrabold ${c.ativa ? '' : 'text-zinc-400'}`}>{c.nome}</h3>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider ${c.ativa ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-200 text-zinc-600'}`}>{c.ativa ? 'No ar' : 'Oculta'}</span>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[['Unidades', r.unidades], ['Sabores', r.sabores], ['Preços próprios', r.precos]].map(([k, v]) => (
                    <div key={k} className="rounded-2xl bg-zinc-50 py-2"><dt className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">{k}</dt><dd className="text-lg font-extrabold tabular-nums">{v}</dd></div>
                  ))}
                </dl>
                <div className="mt-3 flex gap-2">
                  <Botao variante="claro" tamanho="sm" className="flex-1" onClick={() => setEditando({ id: c.id, nome: c.nome })}><Icone nome="lapis" className="w-4 h-4" /> Renomear</Botao>
                  <Botao variante={c.ativa ? 'claro' : 'sucesso'} tamanho="sm" className="flex-1" onClick={() => visibilidade(c, !c.ativa)}>{c.ativa ? 'Ocultar' : 'Reativar'}</Botao>
                  <Botao variante="perigo" tamanho="sm" aria-label={`Excluir ${c.nome}`} onClick={() => excluir(c)}><Icone nome="lixo" className="w-4 h-4" /></Botao>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-zinc-400">{ind.cidade.size} {ind.cidade.size === 1 ? 'cidade' : 'cidades'}. Cidade oculta some da loja e do PDV, mas mantém o histórico.</p>

      <Folha
        aberta={!!editando}
        onFechar={() => setEditando(null)}
        titulo={editando?.id ? 'Renomear cidade' : 'Nova cidade'}
        largura="max-w-md"
        rodape={<Botao tamanho="lg" className="w-full" carregando={salvando} onClick={salvar}>Salvar</Botao>}
      >
        <form onSubmit={(e) => { e.preventDefault(); salvar(); }}>
          <Campo rotulo="Nome da cidade">
            {(id) => <input id={id} autoFocus value={editando?.nome ?? ''} onChange={(e) => setEditando((x) => x && { ...x, nome: e.target.value })} placeholder="Ex: Formosa" className={classeInput} />}
          </Campo>
        </form>
      </Folha>
    </div>
  );
}
