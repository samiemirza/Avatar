import { useCallback, useEffect, useMemo, useState } from "react";
import { getStoredSession, logout, type AuthSession } from "./auth/localAuth";
import AccountMenu from "./components/AccountMenu";
import AnatomyViewer from "./components/AnatomyViewer";
import ControlPanel from "./components/ControlPanel";
import AuthPage from "./components/auth/AuthPage";
import { ORGAN_CONFIG } from "./config/organs";
import { useOrganVisibility } from "./hooks/useOrganVisibility";
import type { ViewerModelStatus } from "./types/anatomy";

type AnatomyModel = "female" | "male";

const MODEL_PATH_BY_TYPE: Record<AnatomyModel, string> = {
  female: "/models/woman.glb",
  male: "/models/man.glb",
};

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [activeModel, setActiveModel] = useState<AnatomyModel>("female");
  const [selectedOrganId, setSelectedOrganId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [resetViewToken, setResetViewToken] = useState(0);
  const [modelStatus, setModelStatus] = useState<ViewerModelStatus>({
    loaded: false,
    foundIds: [],
    missingIds: [],
  });

  const organIds = useMemo(() => ORGAN_CONFIG.map((organ) => organ.id), []);
  const {
    visibilityById,
    isIsolating,
    visibleCount,
    toggleVisibility,
    showAll,
    hideAll,
    toggleIsolation,
  } = useOrganVisibility(organIds);
  const modelPath = MODEL_PATH_BY_TYPE[activeModel];

  const handleModelStatusChange = useCallback((status: ViewerModelStatus) => {
    setModelStatus(status);
  }, []);

  const foundOrganIds = useMemo(() => new Set(modelStatus.foundIds), [modelStatus.foundIds]);
  const missingOrganIds = useMemo(() => new Set(modelStatus.missingIds), [modelStatus.missingIds]);

  useEffect(() => {
    let isMounted = true;

    getStoredSession().then((storedSession) => {
      if (!isMounted) {
        return;
      }
      setSession(storedSession);
      setIsCheckingSession(false);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setSelectedOrganId(null);
    showAll();
    setModelStatus({
      loaded: false,
      foundIds: [],
      missingIds: [],
    });
  }, [activeModel, showAll]);

  const handleLogout = useCallback(() => {
    logout();
    setSession(null);
  }, []);

  if (isCheckingSession) {
    return (
      <div className="app-loading" role="status" aria-live="polite">
        <div className="loading-mark" aria-hidden="true" />
        <span>Loading workspace...</span>
      </div>
    );
  }

  if (!session) {
    return <AuthPage onAuthenticated={setSession} />;
  }

  return (
    <div className="app-root">
      <AccountMenu name={session.user.name} email={session.user.email} onLogout={handleLogout} />

      <aside className="sidebar">
        <ControlPanel
          activeModel={activeModel}
          organs={ORGAN_CONFIG}
          foundOrganIds={foundOrganIds}
          missingOrganIds={missingOrganIds}
          selectedOrganId={selectedOrganId}
          visibilityById={visibilityById}
          searchQuery={searchQuery}
          isModelLoaded={modelStatus.loaded}
          isIsolating={isIsolating}
          visibleCount={visibleCount}
          onSearchChange={setSearchQuery}
          onSelectOrgan={setSelectedOrganId}
          onToggleVisibility={toggleVisibility}
          onShowAll={showAll}
          onHideAll={hideAll}
          onToggleIsolation={() => toggleIsolation(selectedOrganId)}
          onResetView={() => setResetViewToken((prev) => prev + 1)}
          onModelChange={setActiveModel}
        />
      </aside>

      <main className="viewer-pane">
        <AnatomyViewer
          modelPath={modelPath}
          organs={ORGAN_CONFIG}
          selectedOrganId={selectedOrganId}
          visibilityById={visibilityById}
          resetViewToken={resetViewToken}
          onModelStatusChange={handleModelStatusChange}
          onSelectOrgan={setSelectedOrganId}
        />
      </main>
    </div>
  );
}
