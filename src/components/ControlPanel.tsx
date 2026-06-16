import type { OrganConfigEntry } from "../types/anatomy";

interface ControlPanelProps {
  activeModel: "female" | "male";
  organs: OrganConfigEntry[];
  foundOrganIds: Set<string>;
  missingOrganIds: Set<string>;
  selectedOrganId: string | null;
  visibilityById: Record<string, boolean>;
  searchQuery: string;
  isModelLoaded: boolean;
  isIsolating: boolean;
  visibleCount: number;
  onSearchChange: (value: string) => void;
  onSelectOrgan: (organId: string | null) => void;
  onToggleVisibility: (organId: string) => void;
  onShowAll: () => void;
  onHideAll: () => void;
  onToggleIsolation: () => void;
  onResetView: () => void;
  onModelChange: (model: "female" | "male") => void;
}

function ModelIcon({ model }: { model: "female" | "male" }) {
  if (model === "female") {
    return (
      <svg className="model-icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="8" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M12 12.8V20.5M8.8 17.4h6.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg className="model-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9.2" cy="14.8" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12.5 11.5L19.6 4.4M15.6 4.4h4v4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function getSelectedLabel(organs: OrganConfigEntry[], selectedOrganId: string | null): string {
  if (!selectedOrganId) {
    return "None";
  }
  const selected = organs.find((organ) => organ.id === selectedOrganId);
  return selected?.label ?? "Unknown";
}

export default function ControlPanel({
  activeModel,
  organs,
  foundOrganIds,
  missingOrganIds,
  selectedOrganId,
  visibilityById,
  searchQuery,
  isModelLoaded,
  isIsolating,
  visibleCount,
  onSearchChange,
  onSelectOrgan,
  onToggleVisibility,
  onShowAll,
  onHideAll,
  onToggleIsolation,
  onResetView,
  onModelChange,
}: ControlPanelProps) {
  const modelLabel = activeModel === "female" ? "Female" : "Male";
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredOrgans = organs.filter((organ) => {
    if (!normalizedQuery) {
      return true;
    }
    return (
      organ.label.toLowerCase().includes(normalizedQuery) ||
      organ.nodeName.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <div className="panel-shell">
      <div className="panel-header">
        <span>{modelLabel} Anatomy Controls</span>
      </div>

      <div className="panel-section">
        <div className="section-title">Model</div>
        <div className="button-row model-switch-row">
          <button
            type="button"
            className={`model-switch-button ${activeModel === "female" ? "is-active" : ""}`}
            onClick={() => onModelChange("female")}
            aria-pressed={activeModel === "female"}
          >
            <ModelIcon model="female" />
            <span>Female</span>
          </button>
          <button
            type="button"
            className={`model-switch-button ${activeModel === "male" ? "is-active" : ""}`}
            onClick={() => onModelChange("male")}
            aria-pressed={activeModel === "male"}
          >
            <ModelIcon model="male" />
            <span>Male</span>
          </button>
        </div>
      </div>

      <div className="panel-section">
        <div className="section-title">Status</div>
        <div className="status-grid">
          <span className="status-key">Model:</span>
          <span className="status-value">{isModelLoaded ? "Loaded" : "Loading..."}</span>
          <span className="status-key">Organs found:</span>
          <span className="status-value">
            {foundOrganIds.size}/{organs.length}
          </span>
          <span className="status-key">Visible:</span>
          <span className="status-value">{visibleCount}</span>
          <span className="status-key">Selected:</span>
          <span className="status-value">{getSelectedLabel(organs, selectedOrganId)}</span>
        </div>
        {missingOrganIds.size > 0 && (
          <div className="warning-banner">
            {missingOrganIds.size} configured organ node
            {missingOrganIds.size === 1 ? "" : "s"} not found in GLB.
          </div>
        )}
      </div>

      <div className="panel-section">
        <div className="button-row">
          <button type="button" onClick={onShowAll}>
            Show All
          </button>
          <button type="button" onClick={onHideAll}>
            Hide All
          </button>
        </div>
        <div className="button-row">
          <button
            type="button"
            className={isIsolating ? "isolate-active" : ""}
            onClick={onToggleIsolation}
            disabled={!selectedOrganId}
            title={!selectedOrganId ? "Select an organ first" : undefined}
          >
            {isIsolating ? "Restore Visibility" : "Isolate Selected"}
          </button>
          <button type="button" onClick={onResetView}>
            Reset View
          </button>
        </div>
      </div>

      <div className="panel-section">
        <input
          className="search-input"
          type="text"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search organs..."
          autoComplete="off"
        />
      </div>

      <div className="panel-section organ-list-section">
        <div className="section-title">Organs</div>
        <div className="organ-list">
          {filteredOrgans.map((organ) => {
            const isSelected = selectedOrganId === organ.id;
            const isFound = foundOrganIds.has(organ.id);
            const isVisible = visibilityById[organ.id] ?? true;
            return (
              <div
                key={organ.id}
                className={`organ-row ${isSelected ? "selected" : ""} ${
                  !isFound ? "missing" : ""
                }`}
                onClick={() => onSelectOrgan(organ.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectOrgan(organ.id);
                  }
                }}
              >
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={() => onToggleVisibility(organ.id)}
                  onClick={(event) => event.stopPropagation()}
                  disabled={!isFound}
                />
                <div className="organ-meta">
                  <div className="organ-label">{organ.label}</div>
                  <div className="organ-node">{organ.nodeName}</div>
                </div>
                {!isFound && <div className="organ-missing-tag">Missing</div>}
              </div>
            );
          })}
          {filteredOrgans.length === 0 && <div className="empty-list">No organs match search.</div>}
        </div>
      </div>
    </div>
  );
}
