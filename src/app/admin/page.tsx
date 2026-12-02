"use client";

import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { formatBRL, formatPrecoInput, parsePreco, escapeLike } from '@/lib/format';
import Link from 'next/link';
import { entrar, perfilAtual, sair } from '@/lib/auth';

export default function AdminDashboard() {
  const [isAutenticado, setIsAutenticado] = useState(false);
  const [emailDigitado, setEmailDigitado] = useState("");
  const [senhaDigitada, setSenhaDigitada] = useState("");
  const [erroSenha, setErroSenha] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [verificandoSessao, setVerificandoSessao] = useState(true);
  const [loading, setLoading] = useState(true);
  const [erroCarga, setErroCarga] = useState("");

  const [abaAtiva, setAbaAtiva] = useState<'vendas' | 'estoque' | 'produtos' | 'sabores' | 'cidades' | 'importacao'>('vendas');

  const [estoque, setEstoque] = useState<any[]>([]);
  const [cidadesList, setCidadesList] = useState<any[]>([]);
  const [produtosList, setProdutosList] = useState<any[]>([]);
  const [saboresList, setSaboresList] = useState<any[]>([]);
  const [vendasList, setVendasList] = useState<any[]>([]);

  // 🚀 NOVOS ESTADOS: Filtros de Venda
  const [filtroVendaDataInicio, setFiltroVendaDataInicio] = useState("");
  const [filtroVendaDataFim, setFiltroVendaDataFim] = useState("");
  const [filtroVendaVendedor, setFiltroVendaVendedor] = useState("");
  const [filtroVendaCidade, setFiltroVendaCidade] = useState("");
  
  const [filtroEstoque, setFiltroEstoque] = useState("");

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [itemEditando, setItemEditando] = useState<any>(null);
  const [novaQuantidade, setNovaQuantidade] = useState<number>(0);
  const [novoNomeSabor, setNovoNomeSabor] = useState("");
  
  const [isAddEstoqueModalOpen, setIsAddEstoqueModalOpen] = useState(false);
  const [formEstoque, setFormEstoque] = useState({ cidade_id: '', produto_id: '', sabor_id: '', quantidade: 1 });

  const [isAddProdutoModalOpen, setIsAddProdutoModalOpen] = useState(false);
  const [formProduto, setFormProduto] = useState({ nome: '', descricao: '', preco: '' });

  // 🚀 NOVO ESTADO: Edição de Produto (Valor, Nome, Descrição)
  const [isEditProdutoModalOpen, setIsEditProdutoModalOpen] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<any>(null);
  const [editFormProduto, setEditFormProduto] = useState({ nome: '', descricao: '', preco: '' });

  const [isAddSaborModalOpen, setIsAddSaborModalOpen] = useState(false);
  const [formSabor, setFormSabor] = useState({ produto_id: '', nome: '' });

  const [isAddCidadeModalOpen, setIsAddCidadeModalOpen] = useState(false);
  const [formCidade, setFormCidade] = useState<{ id?: number; nome: string }>({ nome: '' });

  // Preço do produto por cidade (vazio = usa o preço padrão)
  const [precosList, setPrecosList] = useState<{ produto_id: number; cidade_id: number; preco: number }[]>([]);
  const [precosCidade, setPrecosCidade] = useState<Record<number, string>>({});

  const precosPorProduto = useMemo(() => {
    const mapa = new Map<number, typeof precosList>();
    for (const pp of precosList) mapa.set(pp.produto_id, [...(mapa.get(pp.produto_id) ?? []), pp]);
    return mapa;
  }, [precosList]);

  // Números de cada cidade para os cards da aba Cidades (calculados uma vez por carga)
  const resumoPorCidade = useMemo(() => {
    const mapa = new Map<number, { unidades: number; precos: number; vendas: number }>();
    const pegar = (id: number) => {
      if (!mapa.has(id)) mapa.set(id, { unidades: 0, precos: 0, vendas: 0 });
      return mapa.get(id)!;
    };
    for (const e of estoque) pegar(e.cidade_id).unidades += e.quantidade;
    for (const pp of precosList) pegar(pp.cidade_id).precos += 1;
    for (const v of vendasList) pegar(v.cidade_id).vendas += 1;
    return mapa;
  }, [estoque, precosList, vendasList]);

  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [produtoImage, setProdutoImage] = useState<any>(null);
  const [imageUrl, setImageUrl] = useState("");

  // 🚀 NOVO ESTADO: Edição de Venda
  const [isEditVendaModalOpen, setIsEditVendaModalOpen] = useState(false);
  const [vendaEditando, setVendaEditando] = useState<any>(null);
  const [novoMetodoPagamento, setNovoMetodoPagamento] = useState("");

  const [salvando, setSalvando] = useState(false);

  // Estados da Importação
  const [textImport, setTextImport] = useState('');
  const [cityImport, setCityImport] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importLogs, setImportLogs] = useState<string[]>([]);

  // Sessão do Supabase Auth: entra direto se já houver um admin logado
  useEffect(() => {
    perfilAtual()
      .then((perfil) => {
        if (perfil?.papel === 'admin') {
          setIsAutenticado(true);
          carregarDados();
        }
      })
      .catch(() => {})
      .finally(() => setVerificandoSessao(false));

    // Saiu em outra aba ou a sessão expirou: volta para a tela de login
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') setIsAutenticado(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (entrando) return;
    if (!emailDigitado.trim() || !senhaDigitada) {
      setErroSenha("Preencha email e senha.");
      return;
    }
    setEntrando(true);
    const resultado = await entrar(emailDigitado, senhaDigitada, ['admin']);
    setEntrando(false);
    setSenhaDigitada("");
    if ('erro' in resultado) {
      setErroSenha(resultado.erro);
      return;
    }
    setErroSenha("");
    setIsAutenticado(true);
    carregarDados();
  };

  const handleLogout = async () => {
    await sair();
    setIsAutenticado(false);
  };

  const carregarDados = async () => {
    setLoading(true);
    
    // Atualizado para puxar IDs necessários nas vendas para podermos devolver o estoque
    // O Supabase devolve no máximo 1000 linhas por consulta: busca as vendas em páginas até acabar
    const carregarTodasVendas = async () => {
      const TAMANHO = 1000;
      const todas: any[] = [];
      for (let inicio = 0; ; inicio += TAMANHO) {
        const { data, error } = await supabase.from('vendas')
          .select(`id, quantidade, valor_total, metodo_pagamento, vendedor_nome, created_at, cidade_id, produto_id, sabor_id, cidade:cidades(nome), produto:produtos(nome), sabor:sabores(nome)`)
          .order('created_at', { ascending: false }).order('id', { ascending: false })
          .range(inicio, inicio + TAMANHO - 1);
        if (error) return { data: null, error };
        todas.push(...data);
        if (data.length < TAMANHO) return { data: todas, error: null };
      }
    };

    const [resEstoque, resCidades, resProdutos, resSabores, resVendas, resPrecos] = await Promise.all([
      supabase.from('estoque').select(`id, quantidade, cidade_id, produto_id, sabor_id, cidade:cidades(nome), produto:produtos(nome), sabor:sabores(nome)`).order('cidade_id'),
      supabase.from('cidades').select('*').order('nome'),
      supabase.from('produtos').select('*').order('nome'),
      supabase.from('sabores').select('*, produto:produtos(nome)').order('nome'),
      carregarTodasVendas(),
      supabase.from('produto_precos').select('produto_id, cidade_id, preco')
    ]);

    const falha = [resEstoque, resCidades, resProdutos, resSabores, resVendas, resPrecos].find(r => r.error);
    setErroCarga(falha?.error ? falha.error.message : "");

    if (resEstoque.data) setEstoque(resEstoque.data);
    if (resCidades.data) setCidadesList(resCidades.data);
    if (resPrecos.data) setPrecosList(resPrecos.data);
    if (resProdutos.data) setProdutosList(resProdutos.data);
    if (resSabores.data) setSaboresList(resSabores.data);
    if (resVendas.data) setVendasList(resVendas.data);

    setLoading(false);
  };

  // ==========================================
  // FUNÇÕES DE SALVAR / EDITAR
  // ==========================================
  const salvarEdicaoEstoque = async () => {
    setSalvando(true);
    const { error } = await supabase.from('estoque').update({ quantidade: novaQuantidade }).eq('id', itemEditando.id);
    if (!error) { setIsEditModalOpen(false); carregarDados(); } else alert("Erro: " + error.message);
    setSalvando(false);
  };

  const salvarNovoEstoque = async () => {
    if (!formEstoque.cidade_id || !formEstoque.produto_id || !formEstoque.sabor_id) return alert("Preencha todos os campos.");
    if (!Number.isInteger(formEstoque.quantidade) || formEstoque.quantidade < 1) return alert("A quantidade precisa ser um número inteiro maior que zero.");
    setSalvando(true);
    // Consulta o banco (e não a lista em memória) para somar em cima do valor atual
    const { data: existentes, error: errBusca } = await supabase.from('estoque').select('id, quantidade')
      .eq('cidade_id', parseInt(formEstoque.cidade_id)).eq('produto_id', parseInt(formEstoque.produto_id)).eq('sabor_id', parseInt(formEstoque.sabor_id)).limit(1);
    const existente = existentes?.[0];
    const { error } = errBusca
      ? { error: errBusca }
      : existente
        ? await supabase.from('estoque').update({ quantidade: existente.quantidade + formEstoque.quantidade }).eq('id', existente.id)
        : await supabase.from('estoque').insert([{ cidade_id: parseInt(formEstoque.cidade_id), produto_id: parseInt(formEstoque.produto_id), sabor_id: parseInt(formEstoque.sabor_id), quantidade: formEstoque.quantidade }]);
    setSalvando(false);
    if (error) return alert("Erro ao salvar a entrada: " + error.message);
    setIsAddEstoqueModalOpen(false); carregarDados();
  };

  const salvarNovoProduto = async () => {
    if (!formProduto.nome || !formProduto.preco) return alert("Nome e Preço são obrigatórios.");
    const precoFormatado = parsePreco(formProduto.preco);
    if (precoFormatado === null) return alert("Preço inválido. Use o formato 85,00.");
    setSalvando(true);
    const { error } = await supabase.from('produtos').insert([{ nome: formProduto.nome, descricao: formProduto.descricao, preco: precoFormatado }]);
    if (!error) { setIsAddProdutoModalOpen(false); setFormProduto({nome: '', descricao: '', preco: ''}); carregarDados(); } else alert("Erro: " + error.message);
    setSalvando(false);
  };

  // 🚀 NOVO: Salvar a edição do PRODUTO (Valor, Nome, etc)
  const abrirEdicaoProduto = (p: any) => {
    setProdutoEditando(p);
    setEditFormProduto({ nome: p.nome, descricao: p.descricao || '', preco: formatPrecoInput(p.preco) });
    const atuais: Record<number, string> = {};
    for (const pp of precosPorProduto.get(p.id) ?? []) atuais[pp.cidade_id] = formatPrecoInput(pp.preco);
    setPrecosCidade(atuais);
    setIsEditProdutoModalOpen(true);
  };

  const salvarEdicaoProduto = async () => {
    if (!editFormProduto.nome.trim() || !editFormProduto.preco) return alert("Nome e Preço são obrigatórios.");
    const precoFormatado = parsePreco(editFormProduto.preco);
    if (precoFormatado === null) return alert("Preço padrão inválido. Use o formato 85,00.");

    // Valida todos os preços por cidade antes de gravar qualquer coisa
    const comPreco: { produto_id: number; cidade_id: number; preco: number }[] = [];
    const semPreco: number[] = [];
    for (const cidade of cidadesList) {
      const texto = (precosCidade[cidade.id] ?? '').trim();
      if (!texto) { semPreco.push(cidade.id); continue; }
      const valor = parsePreco(texto);
      if (valor === null) return alert(`Preço inválido para ${cidade.nome}. Use o formato 85,00 ou deixe em branco para usar o preço padrão.`);
      comPreco.push({ produto_id: produtoEditando.id, cidade_id: cidade.id, preco: valor });
    }

    const salvar = async () => {
      const { error } = await supabase.from('produtos').update({
        nome: editFormProduto.nome.trim(),
        descricao: editFormProduto.descricao,
        preco: precoFormatado
      }).eq('id', produtoEditando.id);
      if (error) return `Nada foi salvo. ${error.message}`;

      if (comPreco.length > 0) {
        const { error: errPrecos } = await supabase.from('produto_precos').upsert(comPreco, { onConflict: 'produto_id,cidade_id' });
        if (errPrecos) return `Nome, descrição e preço padrão foram salvos, mas os preços por cidade não. Abra o pod e salve de novo. ${errPrecos.message}`;
      }
      if (semPreco.length > 0) {
        const { error: errLimpa } = await supabase.from('produto_precos').delete().eq('produto_id', produtoEditando.id).in('cidade_id', semPreco);
        if (errLimpa) return `Quase tudo foi salvo, mas alguns preços por cidade apagados continuam valendo. Abra o pod e salve de novo. ${errLimpa.message}`;
      }
      return null;
    };

    setSalvando(true);
    const falha = await salvar();
    setSalvando(false);
    if (falha) { alert("Erro ao atualizar o produto: " + falha); carregarDados(); return; }
    setIsEditProdutoModalOpen(false);
    carregarDados();
  };

  const salvarNovoSabor = async () => {
    if (!formSabor.nome || !formSabor.produto_id) return alert("Selecione um produto e digite o nome do sabor.");
    setSalvando(true);
    const { error } = await supabase.from('sabores').insert([{ nome: formSabor.nome, produto_id: parseInt(formSabor.produto_id) }]);
    if (!error) { setIsAddSaborModalOpen(false); setFormSabor({produto_id: '', nome: ''}); carregarDados(); } else alert("Erro: " + error.message);
    setSalvando(false);
  };

  const salvarEdicaoNomeSabor = async () => {
    if (!novoNomeSabor.trim()) return alert("O nome do sabor não pode ficar vazio.");
    setSalvando(true);
    const { error } = await supabase.from('sabores').update({ nome: novoNomeSabor }).eq('id', itemEditando.sabor_id);
    if (!error) {
      alert("Nome do sabor atualizado com sucesso!");
      carregarDados();
      setIsEditModalOpen(false);
    } else {
      alert("Erro ao editar o sabor: " + error.message);
    }
    setSalvando(false);
  };

  // Cria ou renomeia (formCidade.id preenchido = edição)
  const salvarCidade = async () => {
    const nome = formCidade.nome.trim();
    if (!nome) return alert("Digite o nome da cidade.");
    const mesmoNome = cidadesList.find(c => c.id !== formCidade.id && c.nome.toLowerCase() === nome.toLowerCase());
    if (mesmoNome && mesmoNome.ativa) return alert(`Já existe uma cidade chamada ${mesmoNome.nome}.`);
    if (mesmoNome && !formCidade.id) {
      // Cidade oculta com o mesmo nome: reativa em vez de duplicar
      if (!confirm(`${mesmoNome.nome} já existe e está oculta. Reativar ela?`)) return;
      return alterarVisibilidadeCidade(mesmoNome, true).then(() => setIsAddCidadeModalOpen(false));
    }
    if (mesmoNome) return alert(`Já existe uma cidade oculta chamada ${mesmoNome.nome}. Reative ela em vez de renomear esta.`);

    setSalvando(true);
    const { error } = formCidade.id
      ? await supabase.from('cidades').update({ nome }).eq('id', formCidade.id)
      : await supabase.from('cidades').insert([{ nome }]);
    setSalvando(false);
    if (error) return alert("Erro ao salvar a cidade: " + error.message);
    setIsAddCidadeModalOpen(false); setFormCidade({ nome: '' }); carregarDados();
  };

  const alterarVisibilidadeCidade = async (cidade: any, ativa: boolean) => {
    setLoading(true);
    const { error } = await supabase.from('cidades').update({ ativa }).eq('id', cidade.id);
    if (error) alert("Erro ao atualizar a cidade: " + error.message);
    carregarDados();
  };

  // Cidade sem vendas é apagada de vez (com o estoque dela). Com vendas, é
  // ocultada, para não perder o histórico do caixa.
  const excluirCidade = async (cidade: any) => {
    const { count: qtdVendas, error: errConta } = await supabase.from('vendas').select('id', { count: 'exact', head: true }).eq('cidade_id', cidade.id);
    if (errConta) return alert("Não foi possível verificar as vendas da cidade: " + errConta.message);

    if ((qtdVendas ?? 0) > 0) {
      if (!cidade.ativa) return alert(`${cidade.nome} já está oculta. Ela tem ${qtdVendas} venda(s) no histórico e por isso não pode ser apagada.`);
      if (!confirm(`${cidade.nome} tem ${qtdVendas} venda(s) no histórico, que seriam perdidas se ela fosse apagada.\n\nEla será OCULTADA: some do site e do PDV, mas o histórico de vendas continua no caixa. Você pode reativar depois.\n\nContinuar?`)) return;
      return alterarVisibilidadeCidade(cidade, false);
    }

    const unidades = resumoPorCidade.get(cidade.id)?.unidades ?? 0;
    if (!confirm(`Apagar ${cidade.nome} definitivamente?${unidades > 0 ? `\n\nO estoque dela (${unidades} un.) também será apagado.` : ''}\n\nIsso não pode ser desfeito.`)) return;

    setLoading(true);
    // O banco apaga o estoque e os preços da cidade junto (on delete cascade).
    // Se surgiu uma venda nesse meio tempo, ele recusa e nada é apagado.
    const { error } = await supabase.from('cidades').delete().eq('id', cidade.id);
    if (error) alert("Não foi possível apagar a cidade (ela pode ter recebido uma venda agora). Tente ocultar.\n\nDetalhes: " + error.message);
    carregarDados();
  };

  const salvarImagemProduto = async () => {
    setSalvando(true);
    const { error } = await supabase.from('produtos').update({ imagem_url: imageUrl }).eq('id', produtoImage.id);
    if (!error) { setIsImageModalOpen(false); setImageUrl(""); carregarDados(); } else alert("Erro ao salvar imagem: " + error.message);
    setSalvando(false);
  };

  const salvarEdicaoVenda = async () => {
    setSalvando(true);
    const { error } = await supabase.from('vendas').update({ metodo_pagamento: novoMetodoPagamento }).eq('id', vendaEditando.id);
    if (!error) { setIsEditVendaModalOpen(false); carregarDados(); } else alert("Erro: " + error.message);
    setSalvando(false);
  };

  // ==========================================
  // 🚀 FUNÇÕES DE EXCLUSÃO
  // ==========================================
  const excluirItemEstoque = async (id: number) => {
    if (!confirm("Tem certeza que deseja apagar este registro de estoque completamente?")) return;
    setLoading(true);
    const { error } = await supabase.from('estoque').delete().eq('id', id);
    if (error) alert("Erro ao apagar o registro: " + error.message);
    setIsEditModalOpen(false);
    carregarDados();
  };

  const excluirProduto = async (id: number) => {
    if (!confirm("⚠️ ATENÇÃO: Tem certeza que deseja apagar este produto? Isso só funcionará se não houver estoque ou vendas vinculadas a ele.")) return;
    setLoading(true);
    const { error } = await supabase.from('produtos').delete().eq('id', id);
    if (error) alert("Não foi possível excluir. Provavelmente existem sabores, estoques ou vendas vinculadas a este produto. Exclua-os primeiro.\n\nDetalhes: " + error.message);
    carregarDados();
  };

  const excluirSabor = async (id: number) => {
    if (!confirm("⚠️ PERIGO: Tem certeza que deseja apagar este sabor DEFINITIVAMENTE do sistema? Todo o estoque dele também será apagado!")) return;
    setLoading(true);
    const { error: errEstoque } = await supabase.from('estoque').delete().eq('sabor_id', id);
    const { error } = errEstoque ? { error: errEstoque } : await supabase.from('sabores').delete().eq('id', id);
    if (error) alert("Não foi possível excluir. Provavelmente existem VENDAS antigas com este sabor.\n\nDetalhes: " + error.message);
    setIsEditModalOpen(false);
    carregarDados();
  };

  const excluirVenda = async (venda: any) => {
    if (!confirm(`Excluir esta venda e DEVOLVER ${venda.quantidade} un. ao estoque?`)) return;
    setLoading(true);
    
    // 1. Deleta a venda
    const { error: errVenda } = await supabase.from('vendas').delete().eq('id', venda.id);
    
    if (!errVenda) {
      // 2. Devolve ao estoque
      const { data: estqs, error: errBusca } = await supabase.from('estoque')
        .select('id, quantidade')
        .eq('cidade_id', venda.cidade_id)
        .eq('produto_id', venda.produto_id)
        .eq('sabor_id', venda.sabor_id)
        .limit(1);
      const estq = estqs?.[0];

      const { error: errDevolucao } = errBusca
        ? { error: errBusca }
        : estq
          ? await supabase.from('estoque').update({ quantidade: estq.quantidade + venda.quantidade }).eq('id', estq.id)
          : await supabase.from('estoque').insert([{ cidade_id: venda.cidade_id, produto_id: venda.produto_id, sabor_id: venda.sabor_id, quantidade: venda.quantidade }]);
      if (errDevolucao) {
        alert(`A venda foi excluída, mas a devolução ao estoque falhou. Ajuste manualmente: +${venda.quantidade} un. de ${venda.produto?.nome} / ${venda.sabor?.nome} em ${venda.cidade?.nome}.\n\nDetalhes: ${errDevolucao.message}`);
      }
    } else {
      alert("Erro ao excluir venda: " + errVenda.message);
    }
    carregarDados();
  };

  // ==========================================
  // IMPORTAÇÃO INTELIGENTE (AGORA COM TRATAMENTO DE ERROS)
  // ==========================================
  const addLog = (msg: string) => setImportLogs(prev => [...prev, msg]);

  const processarLoteWhatsApp = async () => {
    if (!cityImport) return alert("Por favor, selecione a cidade onde esse estoque chegou!");
    if (!textImport.trim()) return alert("Cole a mensagem do WhatsApp na caixa de texto!");

    setIsImporting(true); 
    setImportLogs(["🚀 Iniciando leitura do lote..."]);
    
    try {
      const linhas = textImport.split('\n'); 
      let produtoAtualId = null; 
      let produtoAtualNome = ""; 
      let itensProcessados = 0;

      for (const linha of linhas) {
        const txt = linha.trim(); 
        if (!txt) continue;
        
        if (txt.includes('✅')) {
          const partes = txt.split('✅'); 
          produtoAtualNome = partes[0].trim();
          // Preço: primeiro "R$ 85,00"; senão, o primeiro número depois do ✅ (nunca o número do nome, ex: "V80")
          const precoMatch = txt.match(/R\$\s*:?\s*([\d.,]+)/i) || partes.slice(1).join(' ').match(/(\d[\d.,]*)/);
          const precoAtual = (precoMatch && parsePreco(precoMatch[1])) || 0;
          if (!produtoAtualNome) { produtoAtualId = null; addLog(`⚠️ Linha ignorada (marca sem nome): ${txt}`); continue; }
          addLog(`📦 Marca: ${produtoAtualNome}`);
          
          const { data: pData, error: errBuscaP } = await supabase.from('produtos').select('id').ilike('nome', escapeLike(produtoAtualNome)).limit(1);
          if (errBuscaP) throw errBuscaP;

          if (pData && pData.length > 0) { 
            produtoAtualId = pData[0].id; 
          } else { 
            const { data: newProd, error: errCriaP } = await supabase.from('produtos').insert([{ nome: produtoAtualNome, preco: precoAtual, descricao: 'Importação Rápida' }]).select().single(); 
            if (errCriaP) throw errCriaP;
            produtoAtualId = newProd?.id; 
          }
          continue;
        }

        const matchSabor = txt.match(/^(\d+)\s*[-–]\s*(.+)$/);
        if (matchSabor && produtoAtualId) {
          const quantidade = parseInt(matchSabor[1]); 
          const saborNome = matchSabor[2].trim(); 
          let saborId = null;
          
          const { data: sData, error: errBuscaS } = await supabase.from('sabores').select('id').eq('produto_id', produtoAtualId).ilike('nome', escapeLike(saborNome)).limit(1);
          if (errBuscaS) throw errBuscaS;

          if (sData && sData.length > 0) { 
            saborId = sData[0].id; 
          } else { 
            const { data: newSab, error: errCriaS } = await supabase.from('sabores').insert([{ nome: saborNome, produto_id: produtoAtualId }]).select().single(); 
            if (errCriaS) throw errCriaS;
            saborId = newSab?.id; 
          }
          
          if (saborId) {
            const { data: eData, error: errBuscaE } = await supabase.from('estoque').select('*').eq('cidade_id', parseInt(cityImport)).eq('produto_id', produtoAtualId).eq('sabor_id', saborId).limit(1);
            if (errBuscaE) throw errBuscaE;

            if (eData && eData.length > 0) { 
              const { error: errUpdE } = await supabase.from('estoque').update({ quantidade: eData[0].quantidade + quantidade }).eq('id', eData[0].id); 
              if (errUpdE) throw errUpdE;
            } else { 
              const { error: errInsE } = await supabase.from('estoque').insert([{ cidade_id: parseInt(cityImport), produto_id: produtoAtualId, sabor_id: saborId, quantidade: quantidade }]); 
              if (errInsE) throw errInsE;
            }
            addLog(`   ✅ ${quantidade}x ${saborNome} guardado`); 
            itensProcessados++;
          }
        }
      }
      addLog(`🎉 PRONTO! ${itensProcessados} lotes foram guardados!`); 
      setTextImport(''); 
      carregarDados(); 
    } catch (error: any) {
      addLog(`❌ ERRO ENCONTRADO: ${error.message}`);
      alert(`A importação foi interrompida devido a um erro no sistema. Detalhes no terminal do log.\n\nErro: ${error.message}`);
    } finally {
      setIsImporting(false); 
    }
  };


  // ==========================================
  // AGRUPAMENTOS E FILTROS 
  // ==========================================
  
  // 🚀 FILTRO DE VENDAS COM INTERVALO DE DATAS
  const vendasFiltradas = vendasList.filter(venda => {
    let matchData = true;
    
    if (filtroVendaDataInicio || filtroVendaDataFim) {
      const dataVenda = new Date(venda.created_at);
      
      if (filtroVendaDataInicio) {
        const start = new Date(filtroVendaDataInicio + 'T00:00:00');
        if (dataVenda < start) matchData = false;
      }
      if (filtroVendaDataFim) {
        const end = new Date(filtroVendaDataFim + 'T23:59:59');
        if (dataVenda > end) matchData = false;
      }
    }

    const matchVendedor = filtroVendaVendedor ? venda.vendedor_nome.toLowerCase().includes(filtroVendaVendedor.toLowerCase()) : true;
    const matchCidade = filtroVendaCidade ? venda.cidade?.nome.toLowerCase().includes(filtroVendaCidade.toLowerCase()) : true;
    return matchData && matchVendedor && matchCidade;
  });

  const totalFaturamento = vendasFiltradas.reduce((acc, venda) => acc + (venda.valor_total * venda.quantidade), 0);
  const totalPodsVendidos = vendasFiltradas.reduce((acc, venda) => acc + venda.quantidade, 0);

  // 🚀 FILTRO E AGRUPAMENTO DE ESTOQUE
  let estoqueAgrupadoArray = Object.values(
    estoque.reduce((acc: any, item: any) => {
      const key = `${item.cidade_id}-${item.produto_id}`;
      if (!acc[key]) { acc[key] = { cidade: item.cidade, produto: item.produto, cidade_id: item.cidade_id, produto_id: item.produto_id, total: 0, variacoes: [] }; }
      acc[key].total += item.quantidade; acc[key].variacoes.push(item); return acc;
    }, {})
  ).sort((a: any, b: any) => a.produto?.nome.localeCompare(b.produto?.nome));

  if (filtroEstoque.trim() !== "") {
    const termo = filtroEstoque.toLowerCase();
    estoqueAgrupadoArray = estoqueAgrupadoArray.filter((grupo: any) => {
      const matchCidade = grupo.cidade?.nome.toLowerCase().includes(termo);
      const matchProduto = grupo.produto?.nome.toLowerCase().includes(termo);
      const matchSabor = grupo.variacoes.some((v: any) => v.sabor?.nome.toLowerCase().includes(termo));
      return matchCidade || matchProduto || matchSabor;
    });
  }

  // ==========================================
  // RENDERIZAÇÃO
  // ==========================================
  if (verificandoSessao) return <div className="min-h-screen bg-surface flex items-center justify-center"><div className="w-12 h-12 border-4 border-pink-500/20 border-t-pink-500 rounded-full animate-spin" /></div>;

  if (!isAutenticado) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-6 selection:bg-pink-500 relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-pink-600/10 blur-[120px] rounded-full pointer-events-none" />
        <div className="bg-zinc-900/40 border border-white/5 p-8 sm:p-10 rounded-[2rem] w-full max-w-md shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-700 relative z-10">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-rose-400 tracking-tighter drop-shadow-md">LOVEPOD</h1>
            <p className="text-zinc-500 text-[10px] uppercase tracking-[0.4em] mt-3 font-bold">Workspace Restrito</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-5">
            <div><input type="email" aria-label="Email" autoComplete="username" placeholder="Email" value={emailDigitado} onChange={(e) => setEmailDigitado(e.target.value)} className="w-full bg-black/50 border border-white/10 focus:border-pink-500 rounded-2xl h-14 px-6 text-center text-white placeholder:text-zinc-600 focus:outline-none transition-all shadow-inner" /></div>
            <div><input type="password" aria-label="Senha" autoComplete="current-password" placeholder="Senha" value={senhaDigitada} onChange={(e) => setSenhaDigitada(e.target.value)} className={`w-full bg-black/50 border ${erroSenha ? 'border-red-500 focus:border-red-500' : 'border-white/10 focus:border-pink-500'} rounded-2xl h-14 px-6 text-center text-white placeholder:text-zinc-600 focus:outline-none transition-all shadow-inner`} /></div>
            {erroSenha && <p role="alert" className="text-red-400 text-sm font-bold text-center">{erroSenha}</p>}
            <button type="submit" disabled={entrando} className="w-full bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 disabled:opacity-60 text-white font-black uppercase tracking-widest h-14 rounded-2xl transition-all active:scale-95 shadow-[0_0_30px_rgba(236,72,153,0.3)]">{entrando ? 'Entrando...' : 'Autorizar Acesso'}</button>
            <div className="text-center pt-4"><Link href="/" className="text-zinc-500 hover:text-pink-400 text-xs font-semibold transition-colors flex items-center justify-center gap-2"><span>←</span> Retornar à Loja</Link></div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface text-zinc-100 selection:bg-pink-500 pb-24 font-sans">
      <header className="sticky top-0 z-40 bg-surface/80 backdrop-blur-xl border-b border-white/5 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-4 flex justify-between items-center">
          <div className="flex flex-col"><h1 className="text-xl sm:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-rose-400 tracking-tight uppercase">Dashboard</h1><span className="text-[9px] sm:text-xs text-zinc-500 font-bold uppercase tracking-widest mt-0.5">Control Center</span></div>
          <div className="flex items-center gap-2 sm:gap-4"><Link href="/" target="_blank" className="hidden sm:flex px-5 py-2.5 text-xs bg-zinc-900 border border-white/5 hover:border-pink-500/50 rounded-xl transition-all font-bold">Ver Loja</Link><button onClick={handleLogout} className="p-2.5 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-xl transition-all active:scale-95"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg></button></div>
        </div>

        <nav className="max-w-6xl mx-auto px-4 sm:px-8 flex gap-3 overflow-x-auto pb-4 pt-2 [&::-webkit-scrollbar]:hidden snap-x">
          {[
            { id: 'vendas', label: '📊 Caixa & Vendas' },
            { id: 'importacao', label: '🚀 Importação Inteligente' },
            { id: 'estoque', label: '📦 Estoque' },
            { id: 'produtos', label: '🏷️ Produtos' },
            { id: 'cidades', label: '🏙️ Cidades' } // Aba Sabores Removida
          ].map((aba) => (
            <button key={aba.id} onClick={() => setAbaAtiva(aba.id as any)} className={`snap-start shrink-0 px-6 py-3 rounded-2xl font-bold text-xs sm:text-sm transition-all duration-300 ${abaAtiva === aba.id ? 'bg-pink-600 text-white shadow-[0_4px_20px_rgba(236,72,153,0.4)] scale-100' : 'bg-zinc-900/50 text-zinc-400 hover:bg-zinc-800 hover:text-white border border-white/5 scale-95 hover:scale-100'}`}>
              {aba.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-8 mt-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4"><div className="w-8 h-8 border-4 border-pink-500/20 border-t-pink-500 rounded-full animate-spin" /><span className="text-zinc-500 text-xs font-bold uppercase tracking-widest">Sincronizando...</span></div>
        ) : (
          <>
            {erroCarga && (
              <div role="alert" className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl text-red-300 text-sm flex flex-wrap items-center justify-between gap-3">
                <span>Parte dos dados não carregou e pode estar desatualizada. ({erroCarga})</span>
                <button onClick={carregarDados} className="px-4 py-2 bg-red-500 hover:bg-red-400 text-white rounded-xl text-xs font-bold">Tentar novamente</button>
              </div>
            )}
            {/* ========================================== */}
            {/* ABA 0: CAIXA E VENDAS */}
            {/* ========================================== */}
            {abaAtiva === 'vendas' && (
              <div className="space-y-8">
                
                {/* FILTROS DE VENDA ATUALIZADOS */}
                <div className="bg-zinc-900/40 border border-white/5 rounded-3xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-2 block">Data Inicial</label>
                    <input type="date" value={filtroVendaDataInicio} onChange={e => setFiltroVendaDataInicio(e.target.value)} className="w-full bg-black/50 border border-white/10 focus:border-pink-500 rounded-xl h-12 px-4 text-sm text-white outline-none [color-scheme:dark]" />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-2 block">Data Final</label>
                    <input type="date" value={filtroVendaDataFim} onChange={e => setFiltroVendaDataFim(e.target.value)} className="w-full bg-black/50 border border-white/10 focus:border-pink-500 rounded-xl h-12 px-4 text-sm text-white outline-none [color-scheme:dark]" />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-2 block">Vendedor (Nome)</label>
                    <input type="text" placeholder="Ex: João" value={filtroVendaVendedor} onChange={e => setFiltroVendaVendedor(e.target.value)} className="w-full bg-black/50 border border-white/10 focus:border-pink-500 rounded-xl h-12 px-4 text-sm text-white outline-none" />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold mb-2 block">Cidade</label>
                    <input type="text" placeholder="Ex: Formosa" value={filtroVendaCidade} onChange={e => setFiltroVendaCidade(e.target.value)} className="w-full bg-black/50 border border-white/10 focus:border-pink-500 rounded-xl h-12 px-4 text-sm text-white outline-none" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div className="bg-gradient-to-br from-pink-600/20 to-rose-600/5 border border-pink-500/30 rounded-3xl p-6 sm:p-8 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-pink-500/20 blur-3xl rounded-full" />
                    <h3 className="text-pink-400 text-xs font-black uppercase tracking-widest mb-2 relative z-10">Faturamento Filtrado</h3>
                    <p className="text-4xl sm:text-5xl font-black text-white relative z-10">{formatBRL(totalFaturamento)}</p>
                  </div>
                  <div className="bg-zinc-900/40 border border-white/5 rounded-3xl p-6 sm:p-8 relative overflow-hidden">
                    <h3 className="text-zinc-400 text-xs font-black uppercase tracking-widest mb-2">Pods Vendidos (Filtro)</h3>
                    <p className="text-4xl sm:text-5xl font-black text-white">{totalPodsVendidos} <span className="text-xl text-zinc-600 font-medium">un.</span></p>
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="text-lg font-black text-white">Histórico de Saídas</h2>
                  {vendasFiltradas.length === 0 ? (
                    <div className="p-10 text-center bg-zinc-900/30 border border-white/5 rounded-3xl text-zinc-500">Nenhuma venda encontrada para estes filtros.</div>
                  ) : (
                    <div className="bg-zinc-900/40 border border-white/5 rounded-3xl overflow-hidden overflow-x-auto custom-scrollbar">
                      <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-black/40 text-zinc-400 uppercase font-black text-[10px] tracking-[0.2em]">
                          <tr>
                            <th className="px-6 py-5">Data/Hora</th>
                            <th className="px-6 py-5">Vendedor</th>
                            <th className="px-6 py-5">Produto</th>
                            <th className="px-6 py-5">Cidade</th>
                            <th className="px-6 py-5">Pagamento</th>
                            <th className="px-6 py-5 text-right">Valor</th>
                            <th className="px-6 py-5 text-center">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {vendasFiltradas.map((venda: any) => (
                            <tr key={venda.id} className="hover:bg-zinc-800/40 group">
                              <td className="px-6 py-4 text-xs text-zinc-500">{new Date(venda.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                              <td className="px-6 py-4 font-bold text-white"><span className="bg-white/10 px-2.5 py-1 rounded-md text-xs">{venda.vendedor_nome}</span></td>
                              <td className="px-6 py-4"><p className="font-black text-white text-sm">{venda.produto?.nome}</p><p className="text-xs text-zinc-400">{venda.quantidade}× {venda.sabor?.nome}</p></td>
                              <td className="px-6 py-4 text-zinc-300 font-medium">{venda.cidade?.nome}</td>
                              <td className="px-6 py-4">
                                <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider
                                  ${venda.metodo_pagamento?.startsWith('Pix') ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30' : venda.metodo_pagamento?.startsWith('Cartão') ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' : venda.metodo_pagamento?.startsWith('Div') ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-green-500/20 text-green-400 border border-green-500/30'}`}
                                >{venda.metodo_pagamento}</span>
                              </td>
                              <td className="px-6 py-4 text-right font-black text-pink-500">{formatBRL(venda.valor_total * venda.quantidade)}</td>
                              <td className="px-6 py-4 text-center flex items-center justify-center gap-2">
                                <button onClick={() => { setVendaEditando(venda); setNovoMetodoPagamento(venda.metodo_pagamento); setIsEditVendaModalOpen(true); }} className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors" title="Editar Pagamento">
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                </button>
                                <button onClick={() => excluirVenda(venda)} className="p-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-lg transition-colors" title="Excluir Venda (Devolve o estoque)">
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ABA 1: IMPORTACAO */}
            {abaAtiva === 'importacao' && (
              <div className="space-y-6">
                <div><h2 className="text-2xl font-black text-white">Scanner de Lote</h2><p className="text-zinc-400 text-sm mt-1">Cole a lista do WhatsApp. O sistema cria e atualiza sozinho.</p></div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-zinc-900/40 border border-white/5 p-6 rounded-3xl space-y-6">
                    <div className="space-y-2"><label className="text-xs font-bold text-zinc-400 uppercase tracking-widest">1. Cidade</label><select className="w-full bg-black/50 border border-white/10 rounded-2xl h-14 px-5 font-semibold text-white focus:border-pink-500 outline-none" value={cityImport} onChange={(e) => setCityImport(e.target.value)}><option value="">-- Escolha --</option>{cidadesList.filter(c => c.ativa).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
                    <div className="space-y-2"><label className="text-xs font-bold text-zinc-400 uppercase tracking-widest">2. Texto do WhatsApp</label><textarea className="w-full bg-black/50 border border-white/10 rounded-2xl p-5 text-sm font-mono text-zinc-300 focus:border-pink-500 outline-none custom-scrollbar" rows={10} value={textImport} onChange={(e) => setTextImport(e.target.value)} /></div>
                    <button onClick={processarLoteWhatsApp} disabled={isImporting} className="w-full bg-gradient-to-r from-pink-600 to-rose-500 text-white font-black uppercase tracking-widest h-14 rounded-2xl transition-all active:scale-95 disabled:opacity-50">{isImporting ? 'Lendo...' : 'Processar Estoque'}</button>
                  </div>
                  <div className="bg-[#0a0a0a] border border-white/5 p-6 rounded-3xl flex flex-col h-[500px]">
                    <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /> Terminal</h3>
                    <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar font-mono text-[11px] sm:text-xs text-zinc-400 bg-black/50 p-4 rounded-2xl border border-white/5">{importLogs.map((log, idx) => (<div key={idx} className={`${log.includes('PRONTO') ? 'text-green-400 font-bold text-sm pt-4' : log.includes('NOVO') ? 'text-pink-400' : ''}`}>{log}</div>))}</div>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================== */}
            {/* ABA 2: ESTOQUE (AGORA COM SABORES INCLUSOS) */}
            {/* ========================================== */}
            {abaAtiva === 'estoque' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:justify-between items-start sm:items-center gap-4">
                  <h2 className="text-lg font-black text-white">Inventário & Sabores</h2>
                  <div className="flex w-full sm:w-auto items-center gap-3">
                    {/* FILTRO DE ESTOQUE */}
                    <input type="text" placeholder="Buscar produto, sabor ou cidade..." value={filtroEstoque} onChange={e => setFiltroEstoque(e.target.value)} className="flex-1 sm:w-56 bg-black/50 border border-white/10 focus:border-pink-500 rounded-xl h-10 px-4 text-xs text-white outline-none" />
                    
                    <button onClick={() => {setFormSabor({produto_id: '', nome: ''}); setIsAddSaborModalOpen(true)}} className="bg-purple-600/20 text-purple-400 hover:bg-purple-600 hover:text-white border border-purple-500/30 px-4 py-2.5 rounded-xl text-xs font-bold active:scale-95 transition-all whitespace-nowrap">+ Novo Sabor</button>
                    
                    <button onClick={() => {setFormEstoque({cidade_id: '', produto_id: '', sabor_id: '', quantidade: 1}); setIsAddEstoqueModalOpen(true)}} className="bg-pink-600 hover:bg-pink-500 text-white px-5 py-2.5 rounded-xl text-xs font-bold active:scale-95 shadow-[0_0_15px_rgba(236,72,153,0.3)] whitespace-nowrap">+ Nova Entrada</button>
                  </div>
                </div>

                {estoqueAgrupadoArray.length === 0 ? (
                  <div className="text-center py-10 text-zinc-500">Nenhum estoque encontrado.</div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:hidden">
                      {estoqueAgrupadoArray.map((grupo: any) => (
                        <div key={`${grupo.cidade_id}-${grupo.produto_id}`} className="bg-zinc-900/60 border border-white/5 rounded-2xl p-5 flex flex-col gap-4 relative overflow-hidden">
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="text-[10px] font-black uppercase tracking-wider text-pink-500">{grupo.cidade?.nome}</span>
                              <h3 className="text-xl font-black text-white leading-tight">{grupo.produto?.nome}</h3>
                            </div>
                            <span className="bg-white/10 text-white px-3 py-1.5 rounded-xl text-xs font-black">{grupo.total} un.</span>
                          </div>
                          <div className="space-y-2">
                            <p className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">Sabores (Toque para editar ou excluir)</p>
                            <div className="flex flex-wrap gap-2">
                              {grupo.variacoes.map((item: any) => (
                                <button key={item.id} onClick={() => {setItemEditando(item); setNovaQuantidade(item.quantidade); setNovoNomeSabor(item.sabor?.nome || ""); setIsEditModalOpen(true)}} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition-transform active:scale-95 ${item.quantidade > 3 ? 'bg-green-500/10 text-green-400 border-green-500/20' : item.quantidade > 0 ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>
                                  <span className="text-white">{item.sabor?.nome}</span>
                                  <span className="bg-black/30 px-1.5 py-0.5 rounded-md">{item.quantidade}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="hidden sm:block bg-zinc-900/40 border border-white/5 rounded-3xl overflow-hidden shadow-2xl backdrop-blur-sm">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-black/40 text-zinc-400 uppercase font-black text-[10px] tracking-[0.2em] border-b border-white/5">
                          <tr><th className="px-6 py-5 w-32">Unidade</th><th className="px-6 py-5 w-48">Produto</th><th className="px-6 py-5">Sabores e Quantidades</th><th className="px-6 py-5 text-right w-32">Total</th></tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {estoqueAgrupadoArray.map((grupo: any) => (
                            <tr key={`${grupo.cidade_id}-${grupo.produto_id}`} className="hover:bg-zinc-800/40 transition-colors">
                              <td className="px-6 py-5 text-zinc-300 font-medium align-top">{grupo.cidade?.nome}</td>
                              <td className="px-6 py-5 font-black text-white align-top">{grupo.produto?.nome}</td>
                              <td className="px-6 py-5 align-top">
                                <div className="flex flex-wrap gap-2">
                                  {grupo.variacoes.map((item: any) => (
                                    <button key={item.id} onClick={() => {setItemEditando(item); setNovaQuantidade(item.quantidade); setNovoNomeSabor(item.sabor?.nome || ""); setIsEditModalOpen(true)}} title="Clique para gerenciar (Editar ou Excluir)" className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border hover:opacity-80 transition-opacity cursor-pointer ${item.quantidade > 3 ? 'bg-green-500/10 text-green-400 border-green-500/20' : item.quantidade > 0 ? 'bg-orange-500/10 text-orange-400 border-orange-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>
                                      <span className="text-zinc-200">{item.sabor?.nome}</span>
                                      <span className="bg-black/50 px-1.5 py-0.5 rounded-md text-white">{item.quantidade}</span>
                                    </button>
                                  ))}
                                </div>
                              </td>
                              <td className="px-6 py-5 text-right align-top"><span className="bg-white/10 text-white px-3 py-1.5 rounded-lg text-xs font-bold">{grupo.total} un.</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ABA 3: PRODUTOS */}
            {abaAtiva === 'produtos' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center"><h2 className="text-lg font-black text-white">Catálogo</h2><button onClick={() => {setFormProduto({nome: '', descricao: '', preco: ''}); setIsAddProdutoModalOpen(true)}} className="bg-pink-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold active:scale-95 shadow-[0_0_15px_rgba(236,72,153,0.3)]">+ Criar Pod</button></div>
                <div className="bg-zinc-900/40 border border-white/5 rounded-3xl overflow-hidden overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-black/40 text-zinc-400 uppercase font-black text-[10px] tracking-[0.2em]">
                      <tr>
                        <th className="px-6 py-5 w-20 text-center">Imagem</th>
                        <th className="px-6 py-5">Marca/Modelo</th>
                        <th className="px-6 py-5">Descrição</th>
                        <th className="px-6 py-5 text-right">Preço</th>
                        <th className="px-6 py-5 w-24 text-center">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {produtosList.map((p: any) => (
                        <tr key={p.id} className="hover:bg-zinc-800/40">
                          <td className="px-6 py-3 text-center align-middle">
                            <button onClick={() => { setProdutoImage(p); setImageUrl(p.imagem_url || ""); setIsImageModalOpen(true); }} className="relative group w-12 h-12 bg-black/50 border border-white/5 rounded-xl flex items-center justify-center overflow-hidden hover:border-pink-500 transition-all mx-auto">
                              {p.imagem_url ? <img src={p.imagem_url} alt={p.nome} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" /> : <span className="text-zinc-500 text-xl font-light">+</span>}
                              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm"><span className="text-[9px] text-white font-bold uppercase tracking-widest">Foto</span></div>
                            </button>
                          </td>
                          <td className="px-6 py-5 font-black text-white">{p.nome}</td>
                          <td className="px-6 py-5 text-zinc-400 text-xs truncate max-w-[150px]">{p.descricao || 'Sem descrição'}</td>
                          <td className="px-6 py-5 text-right">
                            <p className="text-pink-400 font-bold">{formatBRL(p.preco)}</p>
                            {(() => {
                              const proprios = precosPorProduto.get(p.id) ?? [];
                              if (proprios.length === 0) return <p className="text-[11px] text-zinc-500">mesmo preço em todas</p>;
                              const valores = proprios.map(pp => Number(pp.preco));
                              const min = Math.min(...valores), max = Math.max(...valores);
                              return (
                                <p className="text-[11px] text-amber-400" title={proprios.map(pp => `${cidadesList.find(c => c.id === pp.cidade_id)?.nome}: ${formatBRL(pp.preco)}`).join('\n')}>
                                  {proprios.length} cidade{proprios.length > 1 ? 's' : ''} com preço próprio · {min === max ? formatBRL(min) : `${formatBRL(min)}–${formatBRL(max)}`}
                                </p>
                              );
                            })()}
                          </td>
                          <td className="px-6 py-5 text-center flex items-center justify-center gap-2">
                            <button
                              onClick={() => abrirEdicaoProduto(p)}
                              aria-label={`Editar ${p.nome}`}
                              className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors"
                              title="Editar nome, descrição e preços"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                            </button>
                            {/* BOTÃO EXCLUIR PRODUTO */}
                            <button onClick={() => excluirProduto(p.id)} className="p-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-lg transition-colors" title="Excluir Produto">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ABA 4: CIDADES */}
            {abaAtiva === 'cidades' && (
              <div className="space-y-6">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-lg font-black text-white">Praças de Atuação</h2>
                    <p className="text-zinc-400 text-sm mt-1">Os preços por cidade são definidos na aba Produtos, no botão de editar de cada pod.</p>
                  </div>
                  <button onClick={() => {setFormCidade({nome: ''}); setIsAddCidadeModalOpen(true)}} className="bg-pink-600 hover:bg-pink-500 text-white px-5 py-2.5 rounded-xl text-xs font-bold active:scale-95 shadow-[0_0_15px_rgba(236,72,153,0.3)]">+ Nova Praça</button>
                </div>

                {cidadesList.length === 0 ? (
                  <div className="p-10 text-center bg-zinc-900/30 border border-white/5 rounded-3xl text-zinc-400">Nenhuma cidade cadastrada.</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {cidadesList.map((c: any) => {
                      const { unidades = 0, precos: precosProprios = 0, vendas: vendasDaCidade = 0 } = resumoPorCidade.get(c.id) ?? {};
                      return (
                        <div key={c.id} className={`border rounded-3xl p-5 flex flex-col gap-4 ${c.ativa ? 'bg-zinc-900/40 border-white/5' : 'bg-zinc-950 border-dashed border-white/10'}`}>
                          <div className="flex justify-between items-start gap-3">
                            <h3 className={`text-xl font-black leading-tight break-words ${c.ativa ? 'text-white' : 'text-zinc-500'}`}>{c.nome}</h3>
                            {c.ativa
                              ? <span className="shrink-0 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md bg-green-500/10 text-green-400 border border-green-500/20">No site</span>
                              : <span className="shrink-0 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md bg-zinc-800 text-zinc-400 border border-white/10">Oculta</span>}
                          </div>
                          <dl className="grid grid-cols-3 gap-2 text-center">
                            <div className="bg-black/40 rounded-xl py-2"><dt className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Estoque</dt><dd className="text-white font-black">{unidades}</dd></div>
                            <div className="bg-black/40 rounded-xl py-2"><dt className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Preços</dt><dd className="text-white font-black">{precosProprios}</dd></div>
                            <div className="bg-black/40 rounded-xl py-2"><dt className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Vendas</dt><dd className="text-white font-black">{vendasDaCidade}</dd></div>
                          </dl>
                          <div className="flex gap-2 mt-auto">
                            <button onClick={() => { setFormCidade({ id: c.id, nome: c.nome }); setIsAddCidadeModalOpen(true); }} className="flex-1 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition-colors">Editar nome</button>
                            <button onClick={() => alterarVisibilidadeCidade(c, !c.ativa)} className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors ${c.ativa ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300' : 'bg-green-500/15 hover:bg-green-500/25 text-green-400'}`}>{c.ativa ? 'Ocultar' : 'Reativar'}</button>
                            <button onClick={() => excluirCidade(c)} aria-label={`Excluir ${c.nome}`} title="Excluir cidade" className="px-3 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white transition-colors">
                              <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* ========================================== */}
      {/* MODAIS */}
      {/* ========================================== */}

      {/* 1. 🚀 Modal Ajustar/Excluir Estoque e SABOR */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-[#0a0a0a] border border-white/10 rounded-t-[2.5rem] sm:rounded-[2.5rem] w-full max-w-sm p-8 space-y-6 shadow-2xl animate-in slide-in-from-bottom-full sm:zoom-in-95 duration-300 relative">
            
            <button onClick={() => excluirItemEstoque(itemEditando.id)} className="absolute top-6 right-6 p-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-xl transition-all" title="Apagar Registro">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </button>

            <div className="text-center space-y-1 pr-8">
              <h3 className="text-2xl font-black text-white tracking-tight">Gerenciar Sabor</h3>
              <p className="text-pink-500 text-sm font-black uppercase tracking-widest">{itemEditando?.produto?.nome}</p>
              <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">{itemEditando?.cidade?.nome}</p>
            </div>

            <div className="bg-zinc-900/50 p-6 rounded-[2rem] border border-white/5 space-y-6 shadow-inner">
              
              {/* EDITAR NOME DO SABOR */}
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-2">Editar Nome do Sabor</label>
                <div className="flex gap-2">
                  <input type="text" value={novoNomeSabor} onChange={(e) => setNovoNomeSabor(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-xl h-12 px-4 text-sm text-white focus:border-pink-500 outline-none transition-all" />
                  <button onClick={salvarEdicaoNomeSabor} disabled={salvando} className="bg-zinc-800 hover:bg-pink-600 text-white px-4 rounded-xl text-xs font-bold transition-colors active:scale-95">Salvar</button>
                </div>
              </div>

              <div className="h-px w-full bg-white/5" />

              {/* EDITAR ESTOQUE */}
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-2">Quantidade em Estoque</label>
                <div className="flex items-center justify-center gap-4">
                  <button onClick={() => setNovaQuantidade(Math.max(0, novaQuantidade - 1))} className="w-12 h-12 rounded-full bg-zinc-800 hover:bg-pink-600 text-2xl font-black text-white flex items-center justify-center active:scale-90 transition-all">-</button>
                  <div className="relative flex flex-col items-center justify-center">
                    <input type="number" value={novaQuantidade} onChange={(e) => setNovaQuantidade(Math.max(0, parseInt(e.target.value) || 0))} className="w-20 bg-transparent text-center text-5xl font-black text-white focus:outline-none focus:text-pink-500 transition-colors p-0 m-0" style={{ WebkitAppearance: 'none', margin: 0 }} />
                  </div>
                  <button onClick={() => setNovaQuantidade(novaQuantidade + 1)} className="w-12 h-12 rounded-full bg-zinc-800 hover:bg-pink-600 text-2xl font-black text-white flex items-center justify-center active:scale-90 transition-all">+</button>
                </div>
                <div className="grid grid-cols-4 gap-2 pt-2">
                  <button onClick={() => setNovaQuantidade(0)} className="col-span-4 mb-1 py-2 rounded-xl bg-black border border-white/5 text-zinc-400 hover:text-white hover:bg-zinc-800 text-xs font-black uppercase tracking-widest transition-all active:scale-95">Zerar Estoque</button>
                  <button onClick={() => setNovaQuantidade(Math.max(0, novaQuantidade - 10))} className="py-2 rounded-xl bg-black border border-white/5 text-zinc-400 text-xs font-bold hover:border-pink-500 hover:text-pink-500 active:scale-95 transition-all">-10</button>
                  <button onClick={() => setNovaQuantidade(Math.max(0, novaQuantidade - 5))} className="py-2 rounded-xl bg-black border border-white/5 text-zinc-400 text-xs font-bold hover:border-pink-500 hover:text-pink-500 active:scale-95 transition-all">-5</button>
                  <button onClick={() => setNovaQuantidade(novaQuantidade + 5)} className="py-2 rounded-xl bg-black border border-white/5 text-zinc-400 text-xs font-bold hover:border-pink-500 hover:text-pink-500 active:scale-95 transition-all">+5</button>
                  <button onClick={() => setNovaQuantidade(novaQuantidade + 10)} className="py-2 rounded-xl bg-black border border-white/5 text-zinc-400 text-xs font-bold hover:border-pink-500 hover:text-pink-500 active:scale-95 transition-all">+10</button>
                </div>
              </div>

            </div>

            {/* BOTÕES FINAIS E EXCLUSÃO DO SABOR */}
            <div className="flex flex-col gap-2 pt-2">
              <div className="flex gap-3">
                <button onClick={() => setIsEditModalOpen(false)} className="flex-1 py-3.5 rounded-2xl font-bold bg-zinc-800 hover:bg-zinc-700 text-white transition-all active:scale-95 text-sm">Cancelar</button>
                <button onClick={salvarEdicaoEstoque} disabled={salvando} className="flex-1 py-3.5 rounded-2xl font-black bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white shadow-[0_0_20px_rgba(236,72,153,0.3)] disabled:opacity-50 transition-all active:scale-95 text-sm">{salvando ? 'Salvando...' : 'Confirmar Estoque'}</button>
              </div>
              
              <button onClick={() => excluirSabor(itemEditando.sabor_id)} className="w-full py-3.5 mt-2 rounded-2xl font-bold bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white transition-all active:scale-95 text-xs uppercase tracking-widest flex items-center justify-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                Excluir Sabor Permanentemente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Editar Venda (Pagamento) */}
      {isEditVendaModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-white/10 rounded-[2rem] w-full max-w-sm p-8 space-y-6 shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="text-center space-y-1">
              <h3 className="text-2xl font-black text-white tracking-tight">Editar Venda</h3>
              <p className="text-zinc-400 text-sm">Apenas a forma de pagamento pode ser alterada. Para mudar o produto, exclua a venda e registre novamente.</p>
            </div>
            <div className="space-y-4">
              <select className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={novoMetodoPagamento} onChange={(e) => setNovoMetodoPagamento(e.target.value)}>
                {/* Mantém o registro original (ex: pagamento dividido ou com desconto) como opção, para não ser sobrescrito sem querer */}
                {vendaEditando && !['Pix', 'Cartão', 'Dinheiro'].includes(vendaEditando.metodo_pagamento) && (
                  <option value={vendaEditando.metodo_pagamento}>{vendaEditando.metodo_pagamento}</option>
                )}
                <option value="Pix">Pix</option>
                <option value="Cartão">Cartão (Débito/Crédito)</option>
                <option value="Dinheiro">Dinheiro</option>
              </select>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setIsEditVendaModalOpen(false)} className="flex-1 py-4 rounded-2xl font-bold bg-zinc-800 hover:bg-zinc-700 text-white transition-all active:scale-95 text-sm">Cancelar</button>
              <button onClick={salvarEdicaoVenda} disabled={salvando} className="flex-1 py-4 rounded-2xl font-black bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white shadow-[0_0_20px_rgba(236,72,153,0.3)] disabled:opacity-50 transition-all active:scale-95 text-sm">{salvando ? 'Salvando...' : 'Salvar Alteração'}</button>
            </div>
          </div>
        </div>
      )}

      {/* 🚀 NOVO MODAL: EDITAR PRODUTO (VALOR/NOME) */}
      {isEditProdutoModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="titulo-editar-pod" className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-surface-raised border border-white/10 rounded-t-[2.5rem] sm:rounded-[2.5rem] w-full max-w-md p-6 sm:p-8 space-y-6 shadow-2xl animate-in slide-in-from-bottom-10 sm:zoom-in-95 duration-300 max-h-[92vh] overflow-y-auto custom-scrollbar">
            <h3 id="titulo-editar-pod" className="text-xl font-black text-white text-center">Editar Pod</h3>
            <div className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="pod-nome" className="text-[11px] uppercase tracking-widest text-zinc-400 font-bold ml-2">Marca / Nome</label>
                <input id="pod-nome" type="text" placeholder="Marca / Nome" className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={editFormProduto.nome} onChange={(e) => setEditFormProduto({...editFormProduto, nome: e.target.value})} />
              </div>
              <div className="space-y-1">
                <label htmlFor="pod-descricao" className="text-[11px] uppercase tracking-widest text-zinc-400 font-bold ml-2">Descrição</label>
                <input id="pod-descricao" type="text" placeholder="Puffs, Nicotina, etc" className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={editFormProduto.descricao} onChange={(e) => setEditFormProduto({...editFormProduto, descricao: e.target.value})} />
              </div>
              <div className="space-y-1">
                <label htmlFor="pod-preco" className="text-[11px] uppercase tracking-widest text-zinc-400 font-bold ml-2">Preço padrão (R$)</label>
                <input id="pod-preco" type="text" inputMode="decimal" placeholder="Ex: 85,00" className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={editFormProduto.preco} onChange={(e) => setEditFormProduto({...editFormProduto, preco: e.target.value})} />
                <p className="text-[11px] text-zinc-500 ml-2">Vale para todas as cidades sem preço próprio.</p>
              </div>
            </div>

            {cidadesList.length > 0 && (
              <fieldset className="bg-black/30 border border-white/5 rounded-3xl p-4 sm:p-5 space-y-3">
                <legend className="px-2 text-[11px] uppercase tracking-widest text-pink-400 font-black">Preço por cidade</legend>
                <p className="text-xs text-zinc-400">Deixe em branco para usar o preço padrão.</p>
                {cidadesList.map((c: any) => {
                  const texto = precosCidade[c.id] ?? '';
                  const invalido = texto.trim() !== '' && parsePreco(texto) === null;
                  return (
                    <div key={c.id} className="flex items-center gap-3">
                      <label htmlFor={`preco-cidade-${c.id}`} className={`flex-1 min-w-0 text-sm font-bold truncate ${c.ativa ? 'text-white' : 'text-zinc-500'}`}>
                        {c.nome}{!c.ativa && <span className="ml-2 text-[10px] uppercase text-zinc-500">(oculta)</span>}
                      </label>
                      <input
                        id={`preco-cidade-${c.id}`}
                        type="text"
                        inputMode="decimal"
                        aria-invalid={invalido}
                        placeholder={editFormProduto.preco || 'padrão'}
                        value={texto}
                        onChange={(e) => setPrecosCidade(prev => ({ ...prev, [c.id]: e.target.value }))}
                        className={`w-28 bg-zinc-900 border rounded-xl h-11 px-3 text-right text-sm text-white placeholder:text-zinc-600 outline-none ${invalido ? 'border-red-500' : texto.trim() ? 'border-amber-500/50 focus:border-pink-500' : 'border-white/10 focus:border-pink-500'}`}
                      />
                    </div>
                  );
                })}
              </fieldset>
            )}

            <div className="flex gap-3">
              <button onClick={() => setIsEditProdutoModalOpen(false)} className="flex-1 py-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-sm">Cancelar</button>
              <button onClick={salvarEdicaoProduto} disabled={salvando} className="flex-1 py-3.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-sm disabled:opacity-50">{salvando ? 'Salvando...' : 'Salvar'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Outros Modais (Imagem, Nova Entrada, Novo Produto, Novo Sabor, Nova Cidade)... */}
      {isImageModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-white/10 rounded-[2rem] w-full max-w-sm p-8 space-y-6 shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="text-center space-y-1"><h3 className="text-2xl font-black text-white tracking-tight">Vitrine</h3><p className="text-pink-500 text-sm font-black uppercase tracking-widest">{produtoImage?.nome}</p></div>
            <div className="bg-zinc-900/50 p-6 rounded-[2rem] border border-white/5 flex flex-col items-center gap-6 shadow-inner">
              <div className="w-32 h-32 rounded-2xl bg-black/50 border border-white/5 flex items-center justify-center overflow-hidden">{imageUrl ? (<img src={imageUrl} alt="Preview" className="w-full h-full object-contain" />) : (<span className="text-zinc-600 text-[10px] uppercase font-bold tracking-widest">Sem Imagem</span>)}</div>
              <div className="w-full space-y-2"><label className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-2">URL da Imagem (PNG Transparente)</label><input type="text" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://exemplo.com/foto-pod.png" className="w-full bg-black border border-white/10 focus:border-pink-500 rounded-xl h-12 px-4 text-xs text-white placeholder:text-zinc-600 outline-none transition-all" /></div>
            </div>
            <div className="flex gap-3"><button onClick={() => setIsImageModalOpen(false)} className="flex-1 py-4 rounded-2xl font-bold bg-zinc-800 hover:bg-zinc-700 text-white transition-all active:scale-95 text-sm">Voltar</button><button onClick={salvarImagemProduto} disabled={salvando} className="flex-1 py-4 rounded-2xl font-black bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white shadow-[0_0_20px_rgba(236,72,153,0.3)] disabled:opacity-50 transition-all active:scale-95 text-sm">{salvando ? 'Salvando...' : 'Aplicar Foto'}</button></div>
          </div>
        </div>
      )}

      {isAddEstoqueModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-white/10 rounded-[2.5rem] w-full max-w-sm p-8 space-y-6 animate-in zoom-in-95 duration-300">
            <h3 className="text-xl font-black text-white text-center">Nova Entrada</h3>
            <div className="space-y-4">
              <select className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formEstoque.cidade_id} onChange={(e) => setFormEstoque({...formEstoque, cidade_id: e.target.value})}><option value="">Selecione a Cidade</option>{cidadesList.filter(c => c.ativa).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
              <select className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formEstoque.produto_id} onChange={(e) => setFormEstoque({...formEstoque, produto_id: e.target.value})}><option value="">Selecione o Produto</option>{produtosList.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
              <select className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formEstoque.sabor_id} onChange={(e) => setFormEstoque({...formEstoque, sabor_id: e.target.value})}><option value="">Selecione o Sabor</option>{saboresList.filter(s => s.produto_id.toString() === formEstoque.produto_id).map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
              <input type="number" min="1" aria-label="Quantidade" placeholder="Quantidade" className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formEstoque.quantidade} onChange={(e) => setFormEstoque({...formEstoque, quantidade: parseInt(e.target.value) || 0})} />
            </div>
            <div className="flex gap-3"><button onClick={() => setIsAddEstoqueModalOpen(false)} className="flex-1 py-3 rounded-xl bg-zinc-800 text-white font-bold text-sm">Cancelar</button><button onClick={salvarNovoEstoque} disabled={salvando} className="flex-1 py-3 rounded-xl bg-pink-600 text-white font-bold text-sm">{salvando ? '...' : 'Salvar'}</button></div>
          </div>
        </div>
      )}

      {isAddProdutoModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-white/10 rounded-[2.5rem] w-full max-w-sm p-8 space-y-6 animate-in zoom-in-95 duration-300">
            <h3 className="text-xl font-black text-white text-center">Criar Novo Pod</h3>
            <div className="space-y-4">
              <input type="text" placeholder="Marca / Nome" className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formProduto.nome} onChange={(e) => setFormProduto({...formProduto, nome: e.target.value})} />
              <input type="text" placeholder="Puffs, Nicotina, etc (Opcional)" className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formProduto.descricao} onChange={(e) => setFormProduto({...formProduto, descricao: e.target.value})} />
              <input type="text" placeholder="Preço (ex: 85,00)" className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formProduto.preco} onChange={(e) => setFormProduto({...formProduto, preco: e.target.value})} />
            </div>
            <div className="flex gap-3"><button onClick={() => setIsAddProdutoModalOpen(false)} className="flex-1 py-3 rounded-xl bg-zinc-800 text-white font-bold text-sm">Cancelar</button><button onClick={salvarNovoProduto} disabled={salvando} className="flex-1 py-3 rounded-xl bg-pink-600 text-white font-bold text-sm">{salvando ? '...' : 'Salvar'}</button></div>
          </div>
        </div>
      )}

      {isAddSaborModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-white/10 rounded-[2.5rem] w-full max-w-sm p-8 space-y-6 animate-in zoom-in-95 duration-300">
            <h3 className="text-xl font-black text-white text-center">Adicionar Sabor</h3>
            <div className="space-y-4">
              <select className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formSabor.produto_id} onChange={(e) => setFormSabor({...formSabor, produto_id: e.target.value})}><option value="">Produto Base</option>{produtosList.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
              <input type="text" placeholder="Nome do Sabor (ex: Mint Ice)" className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formSabor.nome} onChange={(e) => setFormSabor({...formSabor, nome: e.target.value})} />
            </div>
            <div className="flex gap-3"><button onClick={() => setIsAddSaborModalOpen(false)} className="flex-1 py-3 rounded-xl bg-zinc-800 text-white font-bold text-sm">Cancelar</button><button onClick={salvarNovoSabor} disabled={salvando} className="flex-1 py-3 rounded-xl bg-pink-600 text-white font-bold text-sm">{salvando ? '...' : 'Salvar'}</button></div>
          </div>
        </div>
      )}

      {isAddCidadeModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="titulo-cidade" className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <form onSubmit={(e) => { e.preventDefault(); salvarCidade(); }} className="bg-surface-raised border border-white/10 rounded-[2.5rem] w-full max-w-sm p-8 space-y-6 animate-in zoom-in-95 duration-300">
            <h3 id="titulo-cidade" className="text-xl font-black text-white text-center">{formCidade.id ? 'Editar Praça' : 'Nova Praça'}</h3>
            <div className="space-y-1">
              <label htmlFor="cidade-nome" className="text-[11px] uppercase tracking-widest text-zinc-400 font-bold ml-2">Nome da cidade</label>
              <input id="cidade-nome" type="text" autoFocus placeholder="Ex: Formosa" className="w-full bg-zinc-900 border border-white/10 rounded-xl h-12 px-4 text-sm text-white outline-none focus:border-pink-500" value={formCidade.nome} onChange={(e) => setFormCidade({...formCidade, nome: e.target.value})} />
            </div>
            <div className="flex gap-3"><button type="button" onClick={() => setIsAddCidadeModalOpen(false)} className="flex-1 py-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-sm">Cancelar</button><button type="submit" disabled={salvando} className="flex-1 py-3.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-sm disabled:opacity-50">{salvando ? 'Salvando...' : 'Salvar'}</button></div>
          </form>
        </div>
      )}
    </div>
  );
}