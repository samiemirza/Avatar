import { useEffect, useMemo, useRef, useState } from "react";

interface AccountMenuProps {
  name: string;
  email: string;
  onLogout: () => void;
}

function getInitials(name: string, email: string) {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return email.slice(0, 2).toUpperCase() || "U";
}

export default function AccountMenu({ name, email, onLogout }: AccountMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const initials = useMemo(() => getInitials(name, email), [email, name]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  return (
    <div className="account-menu" ref={menuRef}>
      <button
        type="button"
        className="account-avatar-button"
        onClick={() => setIsOpen((current) => !current)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label="Open account menu"
      >
        {initials}
      </button>

      {isOpen && (
        <div className="account-popover" role="dialog" aria-label="Account profile">
          <div className="account-popover-header">
            <div className="account-popover-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="account-popover-copy">
              <div className="account-popover-name">{name}</div>
              <div className="account-popover-email">{email}</div>
            </div>
          </div>

          <div className="account-popover-actions">
            <button type="button" disabled>
              Update
            </button>
            <button type="button" onClick={onLogout}>
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
