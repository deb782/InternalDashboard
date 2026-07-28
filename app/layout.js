import './globals.css';
import Providers from './providers';

export const metadata = {
  title: 'Vacation Village — Stakeholder Dashboard',
  description: 'Project inventory, revenue, expenses and stock tracking',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        {/* Brand typefaces (Ivy Presto / Franklin Gothic URW aren't on Google
            Fonts, so we use the closest open equivalents: Playfair Display
            for headings, Libre Franklin — the open-source sibling of
            Franklin Gothic — for body text). Loaded via <link> rather than
            next/font so a blocked or offline network only loses the web
            font, never breaks the build. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700&family=Libre+Franklin:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
