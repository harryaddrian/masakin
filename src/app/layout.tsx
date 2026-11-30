import type { Metadata } from "next";
import "@fontsource-variable/nunito";
import "./globals.css";

export const metadata: Metadata = {
  title: "Masak.in",
  description:
    "Temukan ide resep praktis dari bahan yang tersedia di dapurmu.",
  icons: {
    icon: "/logo-masakin.png",
    shortcut: "/logo-masakin.png",
    apple: "/logo-masakin.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="antialiased">{children}</body>
    </html>
  );
}
