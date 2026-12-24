import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CrowFlow · ITSC Commit",
  description: "CrowFlow: web và bot Zalo giao việc cho CLB ITSC. Dữ liệu lưu trên Google Sheets.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
