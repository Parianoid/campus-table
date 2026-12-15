import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import { Provider } from "@/components/shop/store";
import { Shell } from "@/components/shop/shell";

export const metadata: Metadata = {
  title: "Campus Table · MPSTME Mumbai",
  description:
    "Compare campus food, reserve your lunch and organise event meals.",
  icons: { icon: "/campus-icon.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Provider>
          <Shell>{children}</Shell>
        </Provider>
      </body>
    </html>
  );
}
