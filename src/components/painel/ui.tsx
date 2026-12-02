"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';

/* =====================================================================
   Peças de interface do painel (admin e PDV): mobile-first, tema claro
   da marca. Substituem alert()/confirm() do navegador por telas próprias.
   ===================================================================== */

// ---------- Ícones (traço) ----------
const caminhos = {
  casa: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z',
  recibo: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6M9 16h3',
  caixa: 'M3 7l9-4 9 4v10l-9 4-9-4V7Zm0 0l9 4 9-4M12 11v10',
  etiqueta: 'M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Zm5-5h.01',
  mapa: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  importar: 'M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
  mais: 'M5 12h.01M12 12h.01M19 12h.01',
  sair: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3',
  loja: 'M4 9l1-5h14l1 5M4 9h16M4 9v11h16V9M9 20v-6h6v6',
  busca: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35',
  fechar: 'M6 6l12 12M18 6 6 18',
  lixo: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
  lapis: 'M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alerta: 'M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  seta: 'M9 5l7 7-7 7',
  voltar: 'M15 5l-7 7 7 7',
  mais_sinal: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  pix: 'M12 3l4 4-4 4-4-4 4-4Zm0 10 4 4-4 4-4-4 4-4ZM3 12l4-4 4 4-4 4-4-4Zm10 0 4-4 4 4-4 4-4-4Z',
  cartao: 'M3 6h18v12H3V6Zm0 4h18M7 15h3',
  dinheiro: 'M3 7h18v10H3V7Zm9 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6 10v4m12-4v4',
  dividir: 'M8 3v18M16 3v18M3 8h5m8 0h5M3 16h5m8 0h5',
  usuario: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0',
  grafico: 'M4 20V10m6 10V4m6 16v-7m6 7H2',
  imagem: 'M4 5h16v14H4V5Zm0 10 4-4 4 4 3-3 5 5M15 9h.01',
} as const;
export type NomeIcone = keyof typeof caminhos;

export function Icone({ nome, className = 'w-5 h-5' }: { nome: NomeIcone; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={caminhos[nome]} />
    </svg>
  );
}

// ---------- Botões ----------
type VarianteBotao = 'primario' | 'escuro' | 'claro' | 'perigo' | 'sucesso' | 'fantasma';
const VARIANTES: Record<VarianteBotao, string> = {
  primario: 'bg-grape text-white hover:bg-grape-dark shadow-[0_8px_20px_-10px_rgba(109,40,217,0.8)]',
  escuro: 'bg-ink text-white hover:bg-grape',
  claro: 'bg-zinc-100 text-ink hover:bg-zinc-200',
  perigo: 'bg-red-50 text-red-600 hover:bg-red-600 hover:text-white',
  sucesso: 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-[0_8px_20px_-10px_rgba(16,185,129,0.9)]',
  fantasma: 'text-zinc-500 hover:text-ink hover:bg-zinc-100',
};

export function Botao({
  variante = 'primario', tamanho = 'md', carregando, className = '', children, ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: VarianteBotao; tamanho?: 'sm' | 'md' | 'lg'; carregando?: boolean }) {
  const t = tamanho === 'lg' ? 'min-h-14 px-5 text-base' : tamanho === 'sm' ? 'min-h-9 px-3 text-sm' : 'min-h-12 px-4 text-sm';
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || carregando}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold transition-all active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none ${t} ${VARIANTES[variante]} ${className}`}
    >
      {carregando ? <span className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin" /> : children}
    </button>
  );
}

// ---------- Campos ----------
export function Campo({ rotulo, ajuda, erro, children }: { rotulo: string; ajuda?: string; erro?: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-extrabold uppercase tracking-wider text-zinc-500">{rotulo}</label>
      {children(id)}
      {erro ? <p className="text-xs font-bold text-red-600">{erro}</p> : ajuda ? <p className="text-xs text-zinc-500">{ajuda}</p> : null}
    </div>
  );
}

export const classeInput =
  'w-full min-h-12 rounded-2xl border-2 border-zinc-200 bg-white px-4 text-base text-ink placeholder:text-zinc-400 outline-none transition-colors focus:border-grape aria-[invalid=true]:border-red-500';

// ---------- Controle segmentado (chips de escolha única) ----------
export function Segmentado<T extends string>({
  opcoes, valor, onChange, rotulo, className = '',
}: { opcoes: { valor: T; rotulo: React.ReactNode }[]; valor: T; onChange: (v: T) => void; rotulo: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className={`flex gap-1.5 overflow-x-auto [scrollbar-width:none] ${className}`}>
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          onClick={() => onChange(o.valor)}
          className={`shrink-0 min-h-10 rounded-full px-4 text-sm font-bold transition-colors ${
            valor === o.valor ? 'bg-ink text-white' : 'bg-white text-zinc-600 ring-1 ring-zinc-200 hover:ring-zinc-300'
          }`}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

// ---------- Stepper −/+ ----------
export function Stepper({
  valor, onMenos, onMais, desativarMenos, desativarMais, rotulo, tamanho = 'md',
}: { valor: React.ReactNode; onMenos: () => void; onMais: () => void; desativarMenos?: boolean; desativarMais?: boolean; rotulo: string; tamanho?: 'sm' | 'md' }) {
  const b = tamanho === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  return (
    <div role="group" aria-label={rotulo} className="inline-flex items-center rounded-full bg-zinc-100 p-1">
      <button type="button" onClick={onMenos} disabled={desativarMenos} aria-label="Diminuir" className={`${b} grid place-items-center rounded-full bg-white shadow-sm text-ink hover:text-love disabled:opacity-40 transition-colors active:scale-90`}>
        <Icone nome="menos" className="w-4 h-4" />
      </button>
      <span className={`${tamanho === 'sm' ? 'min-w-8 text-sm' : 'min-w-10 text-base'} px-1 text-center font-extrabold tabular-nums`}>{valor}</span>
      <button type="button" onClick={onMais} disabled={desativarMais} aria-label="Aumentar" className={`${b} grid place-items-center rounded-full bg-white shadow-sm text-ink hover:text-grape disabled:opacity-40 transition-colors active:scale-90`}>
        <Icone nome="mais_sinal" className="w-4 h-4" />
      </button>
    </div>
  );
}

// ---------- Folha (bottom sheet no celular, janela no desktop) ----------
export function Folha({
  aberta, onFechar, titulo, subtitulo, children, rodape, largura = 'max-w-lg',
}: { aberta: boolean; onFechar: () => void; titulo: React.ReactNode; subtitulo?: React.ReactNode; children: React.ReactNode; rodape?: React.ReactNode; largura?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const idTitulo = useId();
  const fecharRef = useRef(onFechar);
  useEffect(() => { fecharRef.current = onFechar; });

  useEffect(() => {
    if (!aberta) return;
    const anterior = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') fecharRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKey); anterior?.focus?.(); };
  }, [aberta]);

  if (!aberta) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div aria-hidden="true" onClick={onFechar} className="absolute inset-0 bg-ink/50 backdrop-blur-[2px] animate-in fade-in duration-200" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className={`relative flex max-h-[92dvh] w-full ${largura} flex-col rounded-t-[1.75rem] bg-white text-ink shadow-2xl outline-none sm:rounded-[1.75rem] animate-sheet-up sm:animate-pop`}
      >
        <div aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-zinc-200 sm:hidden" />
        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3 sm:pt-5">
          <div className="min-w-0">
            <h2 id={idTitulo} className="text-xl font-extrabold leading-tight">{titulo}</h2>
            {subtitulo && <div className="mt-0.5 text-sm text-zinc-500">{subtitulo}</div>}
          </div>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="grid w-10 h-10 shrink-0 place-items-center rounded-full bg-zinc-100 hover:bg-zinc-200 transition-colors">
            <Icone nome="fechar" />
          </button>
        </div>
        <div className="custom-scrollbar flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {rodape && <div className="border-t border-zinc-100 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{rodape}</div>}
      </div>
    </div>
  );
}

// ---------- Avisos (toast) e confirmação ----------
type Aviso = { id: number; texto: string; tipo: 'ok' | 'erro' | 'info' };
type Confirmacao = { titulo: string; texto?: React.ReactNode; acao: string; perigo?: boolean; resolver: (ok: boolean) => void };

const PainelCtx = createContext<{
  avisar: (texto: string, tipo?: Aviso['tipo']) => void;
  confirmar: (c: Omit<Confirmacao, 'resolver'>) => Promise<boolean>;
} | null>(null);

export function PainelProvider({ children }: { children: React.ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);

  const avisar = useCallback((texto: string, tipo: Aviso['tipo'] = 'ok') => {
    const id = Date.now() + Math.random();
    setAvisos((a) => [...a.slice(-2), { id, texto, tipo }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === 'erro' ? 6000 : 3000);
  }, []);

  const confirmar = useCallback((c: Omit<Confirmacao, 'resolver'>) => new Promise<boolean>((resolver) => setConfirmacao({ ...c, resolver })), []);

  const responder = (ok: boolean) => { confirmacao?.resolver(ok); setConfirmacao(null); };

  return (
    <PainelCtx.Provider value={{ avisar, confirmar }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-4">
        {avisos.map((a) => (
          <p
            key={a.id}
            role={a.tipo === 'erro' ? 'alert' : undefined}
            className={`pointer-events-auto flex max-w-md items-start gap-2 rounded-2xl px-4 py-3 text-sm font-bold shadow-xl animate-in fade-in slide-in-from-top-4 ${
              a.tipo === 'erro' ? 'bg-red-600 text-white' : a.tipo === 'info' ? 'bg-ink text-white' : 'bg-emerald-500 text-white'
            }`}
          >
            <Icone nome={a.tipo === 'erro' ? 'alerta' : 'check'} className="w-5 h-5 mt-px" />
            {a.texto}
          </p>
        ))}
      </div>
      <Folha
        aberta={!!confirmacao}
        onFechar={() => responder(false)}
        titulo={confirmacao?.titulo}
        largura="max-w-md"
        rodape={
          <div className="flex gap-2">
            <Botao variante="claro" className="flex-1" onClick={() => responder(false)}>Cancelar</Botao>
            <Botao variante={confirmacao?.perigo ? 'perigo' : 'primario'} className={`flex-1 ${confirmacao?.perigo ? '!bg-red-600 !text-white hover:!bg-red-700' : ''}`} onClick={() => responder(true)}>
              {confirmacao?.acao}
            </Botao>
          </div>
        }
      >
        {confirmacao?.texto && <div className="text-zinc-600 leading-relaxed">{confirmacao.texto}</div>}
      </Folha>
    </PainelCtx.Provider>
  );
}

export function usePainel() {
  const ctx = useContext(PainelCtx);
  if (!ctx) throw new Error('usePainel precisa estar dentro de <PainelProvider>');
  return ctx;
}

/** Mensagem legível de um erro do Supabase ou de rede. */
export function mensagemErro(e: unknown): string {
  if (!e) return 'Erro desconhecido.';
  if (typeof e === 'string') return e;
  const m = (e as { message?: string }).message;
  if (!m) return 'Erro desconhecido.';
  if (/failed to fetch|network/i.test(m)) return 'Sem conexão. Confira a internet e tente de novo.';
  if (/permission denied|42501/i.test(m)) return 'Sem permissão para isso. Entre de novo com um usuário admin.';
  if (/could not find the function/i.test(m)) return 'O banco ainda não tem a atualização 004. Rode a migração no Supabase.';
  return m;
}

// ---------- Estados vazios / carregando ----------
export function Vazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-zinc-200 bg-white/60 px-6 py-10 text-center">
      <p className="font-extrabold text-ink">{titulo}</p>
      {texto && <p className="mt-1 text-sm text-zinc-500">{texto}</p>}
      {acao && <div className="mt-4 flex justify-center">{acao}</div>}
    </div>
  );
}

export function Carregando({ texto = 'Carregando...' }: { texto?: string }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-16 text-zinc-500">
      <span className="w-9 h-9 rounded-full border-4 border-grape/20 border-t-grape animate-spin" />
      <span className="text-sm font-bold">{texto}</span>
    </div>
  );
}

/** Formata data/hora curta: "hoje 14:32", "ontem 09:10" ou "23/11 18:05". */
export function quando(iso: string) {
  const d = new Date(iso);
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const dia = new Date(d); dia.setHours(0, 0, 0, 0);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const diff = Math.round((hoje.getTime() - dia.getTime()) / 86400000);
  if (diff === 0) return `hoje ${hora}`;
  if (diff === 1) return `ontem ${hora}`;
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`;
}
