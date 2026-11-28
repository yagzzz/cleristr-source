"use client";

import { createContext, useContext } from "react";
import { dictionary, type Dictionary } from "./dictionary";
import type { Locale } from "./locale";

const LocaleContext = createContext<Locale>("tr");

// Seçili dil sunucudan (çerez) gelir; tarayıcı bileşenleri metinleri buradan okur.
export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}

export function useT(): Dictionary {
  return dictionary[useContext(LocaleContext)];
}
