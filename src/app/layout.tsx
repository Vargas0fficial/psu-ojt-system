import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PSU OJT Monitoring System",
  description: "Pangasinan State University OJT time monitoring for interns and supervisors.",
  icons: {
    icon: "/images/logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased overflow-x-hidden">
      <body
        // overflow-x-clip (not -hidden): "hidden" turns <body> into a scroll container,
        // and together with overscroll-behavior-y: none in globals.css that makes the
        // mouse wheel stop scrolling the page.
        className="min-h-full flex flex-col overflow-x-clip"
        style={{
          fontFamily:
            '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        }}
      >
        {children}
      </body>
    </html>
  );
}