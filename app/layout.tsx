import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Inventori Sparepart BM",
  description: "Sistem Manajemen Inventori Sparepart",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
