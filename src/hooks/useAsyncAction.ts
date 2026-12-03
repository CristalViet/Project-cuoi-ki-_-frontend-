import { useRef, useState } from 'react';

/** A synchronous lock also catches repeated clicks before React renders disabled controls. */
export function useAsyncAction() {
  const [pending, setPending] = useState<string | null>(null);
  const locked = useRef(false);
  const run = async (key: string, action: () => Promise<unknown>) => {
    if (locked.current) return;
    locked.current = true;
    setPending(key);
    try { await action(); }
    finally { locked.current = false; setPending(null); }
  };
  return { pending, busy: pending !== null, run };
}
