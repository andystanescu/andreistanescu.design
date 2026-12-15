"use client";

import { useCallback, useEffect, useRef } from "react";

/** Own one temporary file URL and release it on replacement or unmount. */
export function useObjectUrl() {
  const current = useRef<string | null>(null);

  const clear = useCallback(() => {
    if (current.current) URL.revokeObjectURL(current.current);
    current.current = null;
  }, []);

  const create = useCallback((file: File) => {
    clear();
    const url = URL.createObjectURL(file);
    current.current = url;
    return url;
  }, [clear]);

  useEffect(() => clear, [clear]);

  return { create, clear };
}
