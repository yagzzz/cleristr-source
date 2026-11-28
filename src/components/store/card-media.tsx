"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { CardImage } from "@/modules/catalog/queries";
import { useT } from "@/i18n/client";

// Kart görseli: birden fazla ürün görseli varsa fare görselin üzerinde soldan sağa gezdikçe kademeli olarak değişir.
export function CardMedia({ href, images, name, priority }: { href: string; images: CardImage[]; name: string; priority: boolean }) {
  const [active, setActive] = useState(0);
  const t = useT();
  const many = images.length > 1;

  function onMove(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!many) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - rect.left) / rect.width) * images.length);
    setActive(Math.max(0, Math.min(images.length - 1, index)));
  }

  return (
    <Link href={href} className="block h-full" aria-label={t.common.viewProduct(name)} onMouseMove={onMove} onMouseLeave={() => setActive(0)}>
      {images.length > 0 ? (
        images.map((image, index) => (
          <Image
            key={image.url + index}
            src={image.url}
            alt={index === 0 ? image.alt || name : ""}
            fill
            sizes="(max-width: 1023px) 50vw, 25vw"
            priority={priority && index === 0}
            className="card-image object-contain"
            data-active={index === active ? "true" : "false"}
          />
        ))
      ) : (
        <span className="grid h-full place-items-center text-sm text-muted">{t.common.imagePending}</span>
      )}
      {many ? (
        <span className="card-steps" aria-hidden="true">
          {images.map((image, index) => <span key={image.url + index} data-active={index === active ? "true" : "false"} />)}
        </span>
      ) : null}
    </Link>
  );
}
