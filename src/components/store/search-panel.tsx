"use client";

import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { formatTry } from "./product-card";

type Result = { id: string; name: string; slug: string; imageUrl: string | null; imageAlt: string | null; priceAmount: number | null; compareAtAmount: number | null };

// Üst çubukta açılan arama paneli (Void düzeni): yazdıkça sonuçlar gelir, Enter mağazadaki tam sonuçlara götürür.
export function SearchPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [searched, setSearched] = useState("");

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        const data = (await response.json()) as { results: Result[] };
        setResults(data.results);
        setSearched(term);
      } catch {}
    }, 200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  const term = query.trim();
  const showResults = term.length >= 2 && searched === term;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!term) return;
    onClose();
    router.push(`/magaza?q=${encodeURIComponent(term)}`);
  }

  return (
    <div id="search-panel" className="search-panel">
      <form role="search" onSubmit={submit} className="search-field">
        <label htmlFor="search-input" className="sr-only">{t.search.label}</label>
        <input ref={inputRef} id="search-input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search.placeholder} autoComplete="off" />
        <button type="button" onClick={onClose} aria-label={t.search.close}><X aria-hidden="true" /></button>
      </form>

      {showResults ? (
        results.length === 0 ? (
          <p className="search-empty" role="status">{t.search.empty}</p>
        ) : (
          <div>
            <p className="search-heading">{t.search.products}</p>
            <ul className="search-results">
              {results.map((product) => (
                <li key={product.id}>
                  <Link href={`/urun/${product.slug}`} onClick={onClose} className="search-card">
                    <span className="search-thumb">
                      {product.imageUrl ? <Image src={product.imageUrl} alt={product.imageAlt || product.name} fill sizes="150px" className="object-contain" /> : null}
                    </span>
                    <span className="search-name">{product.name}</span>
                    {product.priceAmount ? (
                      <>
                        <span className="card-price">{formatTry(product.priceAmount)}</span>
                        {product.compareAtAmount && product.compareAtAmount > product.priceAmount ? <span className="card-compare">{formatTry(product.compareAtAmount)}</span> : null}
                      </>
                    ) : (
                      <span className="text-xs text-muted">{t.common.priceSoon}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )
      ) : null}
    </div>
  );
}
