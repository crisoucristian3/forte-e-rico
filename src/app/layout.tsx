import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Forte & Rico | Nutrição & Finanças',
  description: 'Controlo de défice calórico e gestão financeira pessoal num único painel.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[#f4f7f5] text-slate-900">
        {children}
      </body>
    </html>
  );
}
