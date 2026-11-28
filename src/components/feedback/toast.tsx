"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";

// Üstte kısa süre görünen başarı bildirimi (✓ Başarılı).
export function Toast({ message, duration = 3000 }: { message: string; duration?: number }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), duration);
    return () => window.clearTimeout(timer);
  }, [duration]);

  if (!visible) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast-icon" aria-hidden="true"><Check /></span>
      {message}
    </div>
  );
}
