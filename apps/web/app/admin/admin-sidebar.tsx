"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/index";
import type { UserRole } from "@/lib/supabase/database.types";
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingCart,
  Users,
  Tag,
  Scan,
  UserCog,
  BarChart3,
  Settings,
  ClipboardList,
  LogOut,
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  requiredRoles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard size={16} />,
    requiredRoles: ["owner", "admin", "inventory", "fulfilment", "support", "content", "finance", "analyst"],
  },
  {
    href: "/admin/products",
    label: "Products",
    icon: <Package size={16} />,
    requiredRoles: ["owner", "admin", "content", "inventory"],
  },
  {
    href: "/admin/inventory",
    label: "Inventory",
    icon: <Boxes size={16} />,
    requiredRoles: ["owner", "admin", "inventory"],
  },
  {
    href: "/admin/orders",
    label: "Orders",
    icon: <ShoppingCart size={16} />,
    requiredRoles: ["owner", "admin", "fulfilment", "support", "finance"],
  },
  {
    href: "/admin/customers",
    label: "Customers",
    icon: <Users size={16} />,
    requiredRoles: ["owner", "admin", "support"],
  },
  {
    href: "/admin/promotions",
    label: "Promotions",
    icon: <Tag size={16} />,
    requiredRoles: ["owner", "admin"],
  },
  {
    href: "/admin/stories",
    label: "Stories & Scanner",
    icon: <Scan size={16} />,
    requiredRoles: ["owner", "admin", "content"],
  },
  {
    href: "/admin/staff",
    label: "Staff & Roles",
    icon: <UserCog size={16} />,
    requiredRoles: ["owner", "admin"],
  },
  {
    href: "/admin/reports",
    label: "Reports",
    icon: <BarChart3 size={16} />,
    requiredRoles: ["owner", "admin", "finance", "analyst"],
  },
  {
    href: "/admin/audit",
    label: "Audit Log",
    icon: <ClipboardList size={16} />,
    requiredRoles: ["owner"],
  },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: <Settings size={16} />,
    requiredRoles: ["owner"],
  },
];

export function AdminSidebar({ role }: { role: UserRole }) {
  const pathname = usePathname();

  const visibleItems = NAV_ITEMS.filter((item) =>
    item.requiredRoles.includes(role)
  );

  return (
    <aside className="w-56 bg-zinc-900 border-r border-zinc-800 flex flex-col shrink-0 min-h-screen">
      {/* Logo */}
      <div className="px-4 py-5 border-b border-zinc-800">
        <span className="text-white font-black tracking-widest text-sm">
          PRIME<span className="text-zinc-500">.</span>HOOD
        </span>
        <div className="text-xs text-zinc-500 mt-0.5 uppercase tracking-wide">
          Admin · {role}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
        {visibleItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors",
                isActive
                  ? "bg-white text-black font-medium"
                  : "text-zinc-400 hover:text-white hover:bg-zinc-800"
              )}
            >
              {item.icon}
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-2 py-4 border-t border-zinc-800">
        <form action="/api/auth/logout" method="POST">
          <button
            type="submit"
            className="flex items-center gap-2.5 px-3 py-2 w-full rounded-md text-sm text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <LogOut size={16} />
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
