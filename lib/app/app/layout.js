import './globals.css';

export const metadata = {
  title: 'Butchers Liga | eFootball Live Auction & Tournament',
  description: 'Official Live Auction, Squads, Fixtures & Standings',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#090d16] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
