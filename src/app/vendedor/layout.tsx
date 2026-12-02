import type { Metadata, Viewport } from 'next';
import { PainelProvider } from '@/components/painel/ui';

export const metadata: Metadata = {
  title: 'LOVEPOD | Vendas',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#ffffff',
};

export default function VendedorLayout({ children }: { children: React.ReactNode }) {
  return <PainelProvider>{children}</PainelProvider>;
}
