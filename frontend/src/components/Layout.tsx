import { useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import type { UserResponse, UserRole } from "../api/types";
import { useAuth } from "../hooks/useAuth";
import { cx, focusRing } from "../lib/requestOptions";
import { Avatar } from "./Avatar";
import {
  ChartIcon,
  ChevronDownIcon,
  InboxIcon,
  LayersIcon,
  LifebuoyIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  UsersIcon,
  XIcon,
} from "./icons";

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
}

const WORKSPACE_ITEMS: NavItem[] = [
  { to: "/requests", label: "My Requests", icon: InboxIcon },
  { to: "/requests/new", label: "New Request", icon: PlusIcon },
];

const ADMIN_ITEMS: NavItem[] = [
  { to: "/admin/requests", label: "All Requests", icon: LayersIcon },
  { to: "/admin/users", label: "Users", icon: UsersIcon },
  { to: "/admin/dashboard", label: "Dashboard", icon: ChartIcon },
];

function Brand() {
  return (
    <Link to="/requests" className={cx("flex items-center gap-2.5 rounded-lg py-0.5", focusRing)}>
      <span className="flex size-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
        <LifebuoyIcon size={16} strokeWidth={2} />
      </span>
      <span className="text-sm font-semibold tracking-tight text-slate-900">Service Desk</span>
    </Link>
  );
}

function NavGroup({
  label,
  items,
  onNavigate,
}: {
  label: string;
  items: NavItem[];
  onNavigate?: () => void;
}) {
  const headingId = useId();
  return (
    <div>
      <h2 id={headingId} className="px-2.5 pb-1.5 text-xs font-medium text-slate-500">
        {label}
      </h2>
      <ul aria-labelledby={headingId} className="flex flex-col gap-0.5">
        {items.map(({ to, label: itemLabel, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end
              onClick={onNavigate}
              className={({ isActive }) =>
                cx(
                  "group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
                  isActive
                    ? "bg-indigo-50 font-medium text-indigo-700"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                  focusRing,
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={16}
                    className={cx(
                      isActive ? "text-indigo-600" : "text-slate-500 group-hover:text-slate-700",
                    )}
                  />
                  {itemLabel}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SidebarNav({ isAdmin, onNavigate }: { isAdmin: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-6">
      <NavGroup label="Workspace" items={WORKSPACE_ITEMS} onNavigate={onNavigate} />
      {isAdmin && <NavGroup label="Admin" items={ADMIN_ITEMS} onNavigate={onNavigate} />}
    </nav>
  );
}

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={cx(
        "rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-none ring-1 ring-inset",
        role === "admin"
          ? "bg-indigo-50 text-indigo-700 ring-indigo-200"
          : "bg-slate-100 text-slate-700 ring-slate-200",
      )}
    >
      {role === "admin" ? "Admin" : "User"}
    </span>
  );
}

function UserMenu({ user, onSignOut }: { user: UserResponse; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className={cx(
          "flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 text-left transition-colors hover:bg-slate-100",
          focusRing,
        )}
      >
        <Avatar name={user.full_name} size="md" decorative />
        <span className="hidden min-w-0 sm:block">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-slate-900">{user.full_name}</span>
            <RoleBadge role={user.role} />
          </span>
        </span>
        <span className="sr-only sm:hidden">{user.full_name}, account menu</span>
        <ChevronDownIcon size={14} className="text-slate-500" />
      </button>

      {open && (
        <div
          id={menuId}
          className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/5"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
            <Avatar name={user.full_name} size="md" decorative />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium text-slate-900">{user.full_name}</p>
                <RoleBadge role={user.role} />
              </div>
              <p className="truncate text-xs text-slate-600">{user.email}</p>
            </div>
          </div>
          <div className="p-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className={cx(
                "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900",
                focusRing,
              )}
            >
              <LogOutIcon size={16} className="text-slate-500" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MobileDrawer({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled])",
        );
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open, onClose]);

  return (
    <div
      className={cx("fixed inset-0 z-40 lg:hidden", !open && "pointer-events-none")}
      aria-hidden={!open}
    >
      <div
        className={cx(
          "absolute inset-0 bg-slate-900/30 transition-opacity duration-200",
          open ? "opacity-100" : "opacity-0",
        )}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        inert={!open}
        className={cx(
          "absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 ease-out",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
          <span id={titleId}>
            <Brand />
          </span>
          <button
            type="button"
            onClick={onClose}
            className={cx(
              "rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              focusRing,
            )}
          >
            <XIcon size={18} />
            <span className="sr-only">Close navigation</span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">{children}</div>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const closeDrawer = () => setDrawerOpen(false);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-dvh bg-slate-50 font-sans text-sm text-slate-900 antialiased">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-indigo-700 focus:shadow-md focus:ring-2 focus:ring-indigo-600"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-14 items-center border-b border-slate-200 px-5">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <SidebarNav isAdmin={isAdmin} />
        </div>
      </aside>

      <MobileDrawer open={drawerOpen} onClose={closeDrawer}>
        <SidebarNav isAdmin={isAdmin} onNavigate={closeDrawer} />
      </MobileDrawer>

      <div className="lg:pl-60">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            className={cx(
              "-ml-1.5 rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden",
              focusRing,
            )}
          >
            <MenuIcon size={20} />
            <span className="sr-only">Open navigation</span>
          </button>
          <div className="lg:hidden">
            <Brand />
          </div>
          {user && (
            <div className="ml-auto">
              <UserMenu user={user} onSignOut={handleLogout} />
            </div>
          )}
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl px-4 py-6 focus:outline-none sm:px-6 sm:py-8 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
