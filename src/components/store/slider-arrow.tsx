// CLERIS ok tuşu: ince gövde, ucu logodaki "i" yıldızı. Üzerine gelince gövde uzar, yıldız çeyrek tur döner.
// Karşılama slaytı ve ürün galerisi aynı oku kullanır.
export function SliderArrow({ direction, label, onClick, className = "" }: { direction: "prev" | "next"; label: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" className={`slider-arrow slider-arrow-${direction} ${className}`} onClick={onClick} aria-label={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className={direction === "prev" ? "slider-arrow-flip" : undefined}>
        <line className="slider-arrow-line" x1="5" y1="12" x2="12" y2="12" />
        <path className="slider-arrow-star" d="M16 7.5 Q16.5 11.5 20.5 12 Q16.5 12.5 16 16.5 Q15.5 12.5 11.5 12 Q15.5 11.5 16 7.5 Z" />
      </svg>
    </button>
  );
}
