import { Sora, JetBrains_Mono } from 'next/font/google';

const sora = Sora({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-dash',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-dash-mono',
  display: 'swap',
});

export default function VendorsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${sora.variable} ${jetbrainsMono.variable} dash-font-scope`}>
      {children}
    </div>
  );
}
