"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  addItem,
  parseStoredItems,
  removeItem,
  serializeItems,
  setItemQuantity,
  STORAGE_KEY,
  totalUnits,
  type QuoteItem,
} from "@/lib/quoteStore";

interface QuoteContextValue {
  items: readonly QuoteItem[];
  /** Unidades totales (para el contador del header). */
  count: number;
  /** false hasta leer localStorage: evita parpadeos y hydration mismatch. */
  hydrated: boolean;
  add: (item: QuoteItem) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
}

const QuoteContext = createContext<QuoteContextValue | null>(null);

function readStorage(): QuoteItem[] {
  try {
    return parseStoredItems(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

function writeStorage(items: readonly QuoteItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeItems(items));
  } catch {
    // Modo privado o cuota llena: la cotización sigue viva en memoria.
  }
}

export function QuoteProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<readonly QuoteItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const skipNextWrite = useRef(true);

  useEffect(() => {
    setItems(readStorage());
    setHydrated(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      skipNextWrite.current = true; // viene de otra pestaña: no reescribir
      setItems(readStorage());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (skipNextWrite.current) {
      skipNextWrite.current = false;
      return;
    }
    writeStorage(items);
  }, [items, hydrated]);

  const add = useCallback((item: QuoteItem) => setItems((current) => addItem(current, item)), []);
  const setQuantity = useCallback(
    (key: string, quantity: number) => setItems((current) => setItemQuantity(current, key, quantity)),
    [],
  );
  const remove = useCallback((key: string) => setItems((current) => removeItem(current, key)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<QuoteContextValue>(
    () => ({ items, count: totalUnits(items), hydrated, add, setQuantity, remove, clear }),
    [items, hydrated, add, setQuantity, remove, clear],
  );

  return <QuoteContext.Provider value={value}>{children}</QuoteContext.Provider>;
}

export function useQuote(): QuoteContextValue {
  const context = useContext(QuoteContext);
  if (!context) throw new Error("useQuote debe usarse dentro de <QuoteProvider>");
  return context;
}
