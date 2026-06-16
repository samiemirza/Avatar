import { useCallback, useEffect, useMemo, useState } from "react";

export type OrganVisibilityMap = Record<string, boolean>;

function makeDefaultVisibility(ids: string[]): OrganVisibilityMap {
  return ids.reduce<OrganVisibilityMap>((acc, id) => {
    acc[id] = true;
    return acc;
  }, {});
}

export function useOrganVisibility(organIds: string[]) {
  const [visibilityById, setVisibilityById] = useState<OrganVisibilityMap>(() =>
    makeDefaultVisibility(organIds),
  );
  const [isolateSnapshot, setIsolateSnapshot] = useState<OrganVisibilityMap | null>(null);

  useEffect(() => {
    setVisibilityById((prev) => {
      const next: OrganVisibilityMap = {};
      organIds.forEach((id) => {
        next[id] = prev[id] ?? true;
      });
      return next;
    });
  }, [organIds]);

  const showAll = useCallback(() => {
    setIsolateSnapshot(null);
    setVisibilityById(makeDefaultVisibility(organIds));
  }, [organIds]);

  const hideAll = useCallback(() => {
    setIsolateSnapshot(null);
    setVisibilityById(
      organIds.reduce<OrganVisibilityMap>((acc, id) => {
        acc[id] = false;
        return acc;
      }, {}),
    );
  }, [organIds]);

  const setVisible = useCallback((id: string, visible: boolean) => {
    setVisibilityById((prev) => ({ ...prev, [id]: visible }));
  }, []);

  const toggleVisibility = useCallback((id: string) => {
    setVisibilityById((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const toggleIsolation = useCallback(
    (selectedOrganId: string | null) => {
      if (!selectedOrganId) {
        return;
      }

      if (isolateSnapshot) {
        setVisibilityById(isolateSnapshot);
        setIsolateSnapshot(null);
        return;
      }

      setVisibilityById((prev) => {
        setIsolateSnapshot(prev);
        const next: OrganVisibilityMap = {};
        organIds.forEach((id) => {
          next[id] = id === selectedOrganId;
        });
        return next;
      });
    },
    [isolateSnapshot, organIds],
  );

  const visibleCount = useMemo(
    () => Object.values(visibilityById).filter(Boolean).length,
    [visibilityById],
  );

  return {
    visibilityById,
    isIsolating: isolateSnapshot !== null,
    visibleCount,
    setVisible,
    toggleVisibility,
    showAll,
    hideAll,
    toggleIsolation,
  };
}
