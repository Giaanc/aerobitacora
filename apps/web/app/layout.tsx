import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { bodyFont, displayFont, monoFont } from "../lib/fonts";
import { AuthProvider } from "../lib/auth-context";

export const metadata: Metadata = {
  title: "AeroBitacora",
  description: "Bitacora de vuelo digital offline-first para pilotos"
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body
        className={`${bodyFont.variable} ${displayFont.variable} ${monoFont.variable}`}
      >
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
