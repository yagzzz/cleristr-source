"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { StoreProvider } from "./store-provider";

export function StoreChrome({ children, before, after, trackMarketingCart }: {
  children: ReactNode;
  before: ReactNode;
  after: ReactNode;
  trackMarketingCart: boolean;
}) {
  const path = usePathname();
  if (path === "/admin" || path.startsWith("/admin/")) return <div id="main-content">{children}</div>;
  return (
    <StoreProvider trackMarketingCart={trackMarketingCart}>
      {before}
      <main id="main-content" className="site-main">{children}</main>
      {after}
    </StoreProvider>
  );
}
