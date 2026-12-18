import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/session";
import { Header } from "@/components/header";
import { DebugBridge } from "@/components/debug-bridge";

export const metadata: Metadata = {
  title: "Conduit",
  description: "A place to share your knowledge.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getSessionUser();
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css" />
        {/* The theme's fonts, loaded as the RealWorld templates specify (no build-time download). */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700&display=swap"
        />
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body>
        <Header user={user} />
        {children}
        <footer>
          <div className="container">
            <Link href="/" className="logo-font">
              conduit
            </Link>
            <span className="attribution">
              An interactive learning project. Code &amp; design licensed under MIT.
            </span>
          </div>
        </footer>
        <DebugBridge
          user={user ? { username: user.username, email: user.email, bio: user.bio, image: user.image } : null}
        />
      </body>
    </html>
  );
}
