import { precoPartes } from '@/lib/format';

/** Formas orgânicas de fundo (as "manchas" das artes da marca). Puramente decorativas. */
export function Blob({ className = '', cor = 'currentColor' }: { className?: string; cor?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 200" className={`pointer-events-none absolute ${className}`}>
      <path
        fill={cor}
        d="M43.4,-62.4C55.1,-51.9,62.6,-37.4,68.4,-21.6C74.2,-5.8,78.3,11.3,73.1,25.1C67.9,38.9,53.4,49.4,38.2,58.6C23,67.8,7,75.7,-10.3,77.1C-27.6,78.5,-46.2,73.4,-58.5,61.3C-70.8,49.2,-76.8,30.1,-77.3,11.6C-77.8,-6.9,-72.8,-24.8,-62.6,-37.6C-52.4,-50.4,-37,-58.1,-21.9,-66.9C-6.8,-75.7,8,-85.6,22.1,-83.1C36.2,-80.6,31.7,-72.9,43.4,-62.4Z"
        transform="translate(100 100)"
      />
    </svg>
  );
}

/** Preço no estilo das artes: "R$" pequeno, reais grandes e centavos sobrescritos. */
export function Preco({ valor, className = '' }: { valor: number; className?: string }) {
  const { inteiro, centavos } = precoPartes(valor);
  return (
    <span className={`inline-flex items-start leading-none font-vitrine font-extrabold tracking-tight ${className}`}>
      <span className="sr-only">R$ {inteiro},{centavos}</span>
      <span aria-hidden="true" className="text-[0.38em] mt-[0.2em] mr-[0.15em]">R$</span>
      <span aria-hidden="true">{inteiro}</span>
      <span aria-hidden="true" className="text-[0.42em] mt-[0.12em] ml-[0.05em]">,{centavos}</span>
    </span>
  );
}

export function IconeWhatsApp({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={`shrink-0 ${className}`} fill="currentColor" viewBox="0 0 24 24">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.571-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

export function IconeSacola({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <path d="M6 7h12l-1 13H7L6 7Z" />
      <path d="M9 7a3 3 0 0 1 6 0" />
    </svg>
  );
}

export function SeloMaiorIdade({ className = '' }: { className?: string }) {
  return (
    <p className={`inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] ${className}`}>
      <span aria-hidden="true" className="grid place-items-center w-7 h-7 rounded-full border-2 border-current text-[10px] font-extrabold">18</span>
      Venda proibida para menores de 18 anos
    </p>
  );
}
