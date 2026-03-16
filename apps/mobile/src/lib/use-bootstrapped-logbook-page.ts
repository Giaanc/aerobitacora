import {
  cloneLogbookPage,
  sampleLogbookPage,
  type LogbookPage,
  type LogbookPageSummary
} from "@aerobitacora/shared";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { SqliteLogbookRepository } from "./sqlite-logbook-repository";

export type MobileBootstrapStatus = "loading" | "ready" | "error";
export type MobileBootstrapSource = "sqlite" | "seed" | "fallback" | "empty";

export const useBootstrappedLogbookPage = () => {
  const [status, setStatus] = useState<MobileBootstrapStatus>("loading");
  const [source, setSource] = useState<MobileBootstrapSource>("fallback");
  const [page, setPage] = useState<LogbookPage | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      try {
        if (Platform.OS === "web") {
          if (cancelled) {
            return;
          }

          setPage(cloneLogbookPage(sampleLogbookPage));
          setSource("fallback");
          setStatus("ready");
          return;
        }

        const repository = new SqliteLogbookRepository();
        const pages: LogbookPageSummary[] = await repository.listPages();
        const latestPageId = pages[0]?.id;

        if (latestPageId) {
          const localPage = await repository.getPage(latestPageId);

          if (cancelled) {
            return;
          }

          setPage(localPage);
          setSource("sqlite");
          setStatus("ready");
          return;
        }

        if (!repository.hasSeededSampleData()) {
          const seededPage = cloneLogbookPage(sampleLogbookPage);
          await repository.savePage(seededPage);
          repository.markSeededSampleData();

          if (cancelled) {
            return;
          }

          setPage(seededPage);
          setSource("seed");
          setStatus("ready");
          return;
        }

        if (cancelled) {
          return;
        }

        setPage(null);
        setSource("empty");
        setStatus("ready");
      } catch (error) {
        if (cancelled) {
          return;
        }

        setStatus("error");
        setSource("fallback");
        setPage(cloneLogbookPage(sampleLogbookPage));
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "No se pudo abrir la base local de la app."
        );
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, []);

  return {
    status,
    source,
    page,
    errorMessage
  };
};
