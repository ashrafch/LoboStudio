"use client";

import { useCallback, useLayoutEffect, useState } from "react";
import { loadingOrder, type LoadingPhase } from "./frame-protocol";

type Failure = "renderer" | "scene" | "timeout";
type LoadState = { phase: LoadingPhase; failure?: Failure };
const initial: LoadState = { phase: "startup" };

export function useRendererLoading(
  mode: string,
  revision: string,
  onListening: () => void,
) {
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const [load, setLoad] = useState(initial);
  const connect = useCallback((element: HTMLIFrameElement | null) => {
    setFrame(element);
    if (element) setLoad(initial);
  }, []);
  const retry = useCallback(() => setLoad(initial), []);

  useLayoutEffect(() => {
    if (!frame) return;
    let latest = 0;
    let listening = false;
    let failed = false;
    let deadline: number;
    function fail(failure: Failure) {
      failed = true;
      window.clearTimeout(deadline);
      setLoad({ phase: "startup", failure });
    }
    function watch(ms: number) {
      window.clearTimeout(deadline);
      deadline = window.setTimeout(() => fail("timeout"), ms);
    }
    function receive(event: MessageEvent) {
      if (
        failed ||
        event.origin !== location.origin ||
        event.source !== frame?.contentWindow ||
        event.data?.channel !== "rainaldi"
      )
        return;
      const {
        revision: reportedRevision,
        mode: reportedMode,
        type,
      } = event.data;
      if (reportedRevision !== revision || reportedMode !== mode) {
        fail("renderer");
        return;
      }
      if (type === "failed") {
        fail("scene");
        return;
      }
      if (type === "listening" && !listening) {
        listening = true;
        onListening();
      }
      const index = loadingOrder.indexOf(type);
      if (!listening || index <= latest) return;
      latest = index;
      setLoad({ phase: loadingOrder[index] });
      if (type === "ready") window.clearTimeout(deadline);
      else watch(60_000);
    }
    window.addEventListener("message", receive);
    watch(25_000);
    return () => {
      window.clearTimeout(deadline);
      window.removeEventListener("message", receive);
    };
  }, [frame, mode, revision, onListening]);

  return {
    connect,
    retry,
    phase: load.phase,
    failed: load.failure,
    ready: frame !== null && load.phase === "ready",
  };
}
