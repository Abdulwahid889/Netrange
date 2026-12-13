"use client";

import { useEffect, useState } from "react";
import { TOAST_EVENT } from "../../career/career";
import type { Toast } from "../../career/core";

interface Shown {
  id: number;
  toast: Toast;
}

let nextId = 1;

/** Pop-ups for XP, achievements and level-ups. Mounted once in the root layout. */
export function Toaster() {
  const [items, setItems] = useState<Shown[]>([]);

  useEffect(() => {
    const onToast = (e: Event) => {
      const toast = (e as CustomEvent<Toast>).detail;
      const id = nextId++;
      setItems((cur) => [...cur.slice(-3), { id, toast }]);
      setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== id)), toast.kind === "xp" ? 3500 : 6000);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => window.removeEventListener(TOAST_EVENT, onToast);
  }, []);

  return (
    <div className="toaster" aria-live="polite">
      {items.map(({ id, toast }) => (
        <div key={id} className={`toast ${toast.kind}`} onClick={() => setItems((cur) => cur.filter((x) => x.id !== id))}>
          {toast.kind === "xp" && (
            <>
              <span className="toast-xp">+{toast.xp} XP</span>
              <span>{toast.text}</span>
            </>
          )}
          {toast.kind === "achievement" && (
            <>
              <span className="toast-icon">{toast.icon}</span>
              <div>
                <div className="toast-kicker">Achievement unlocked</div>
                <b>{toast.title}</b>
                <span>{toast.desc}</span>
                <span className="toast-xp">+{toast.xp} XP</span>
              </div>
            </>
          )}
          {toast.kind === "level" && (
            <>
              <span className="toast-level">{toast.level}</span>
              <div>
                <div className="toast-kicker">Level up</div>
                <b>You're now a {toast.title}</b>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
