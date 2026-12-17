import type { Metadata } from "next";
import Link from "next/link";
import { NavBar } from "@/components/NavBar";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = {
  title: "Conduit",
  description: "A place to share your knowledge.",
};

async function Header() {
  const viewer = await getViewer();
  const user = viewer
    ? { username: viewer.username, email: viewer.email, bio: viewer.bio, image: viewer.image }
    : null;
  return <NavBar user={user} />;
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700&display=swap"
        />
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body>
        <Header />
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
      </body>
    </html>
  );
}
