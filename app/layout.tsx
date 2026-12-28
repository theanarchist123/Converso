import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { ToastProvider } from "@/hooks/use-toast";
import { AdminCommandListener } from "@/components/AdminCommandListener";
import { ThemeProvider } from "@/contexts/ThemeContext";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const mono = JetBrains_Mono({
  variable: "--font-code",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Converso", template: "%s | Converso" },
  description: "Learn any topic out loud with a voice tutor that listens, explains and changes course when you're lost.",
};

export const viewport: Viewport = {
  themeColor: "#110e16",
};

// Dark is the default. Light only applies when someone has chosen it.
const themeScript = `try{if(localStorage.getItem('theme')==='light')document.documentElement.classList.remove('dark')}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${archivo.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <ClerkProvider
          appearance={{
            variables: {
              colorPrimary: '#ff6a3d',
              colorTextOnPrimaryBackground: '#17111d',
              colorBackground: 'hsl(var(--popover))',
              colorText: 'hsl(var(--popover-foreground))',
              colorTextSecondary: 'hsl(var(--muted-foreground))',
              colorNeutral: 'hsl(var(--foreground))',
              colorInputBackground: 'hsl(var(--card))',
              colorInputText: 'hsl(var(--foreground))',
              fontFamily: 'var(--font-archivo), sans-serif',
              borderRadius: '0.5rem',
            },
          }}
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          afterSignInUrl="/app"
          afterSignUpUrl="/app"
        >
          <ThemeProvider>
            <ToastProvider>
              <AdminCommandListener />
              {children}
            </ToastProvider>
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
