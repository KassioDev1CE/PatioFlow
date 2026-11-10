import { createFileRoute, Outlet, redirect, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Building2, CalendarClock, History, LayoutDashboard, LogOut, Menu, Shield, Users } from "lucide-react";
import { BILLING_SUSPENSAO_DIAS, diasAtraso } from "@/lib/platform-billing";

// Área exclusiva da plataforma (SaaS): layout próprio, separado do shell da oficina.
// Só o super_admin acessa; os demais são redirecionados para a área da oficina.
export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
    const isSuper = (roles ?? []).some((r) => r.role === "super_admin");
    if (!isSuper) throw redirect({ to: "/dashboard" });
    return { user: data.user };
  },
  component: AdminLayout,
});

function AdminLayout() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: me } = useSession();

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  // Badge: oficinas com assinatura suspensa (atraso >= 5 dias).
  const { data: charges = [] } = useQuery({
    queryKey: ["platform-charges-slim"],
    queryFn: async () =>
      (await supabase.from("platform_charges").select("oficina_id, vencimento, status")).data ?? [],
    refetchInterval: 60000,
  });
  const suspensas = new Set(
    (charges as any[])
      .filter((c) => c.status === "pendente" && diasAtraso(c.vencimento) >= BILLING_SUSPENSAO_DIAS)
      .map((c) => c.oficina_id),
  ).size;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const NAV: { to: string; label: string; icon: any; badge?: number; exact?: boolean }[] = [
    { to: "/admin", label: "Visão geral", icon: LayoutDashboard, exact: true },
    { to: "/admin/assinaturas", label: "Assinaturas & vencimentos", icon: CalendarClock, badge: suspensas },
    { to: "/admin/oficinas", label: "Oficinas", icon: Building2 },
    { to: "/admin/acessos", label: "Acessos", icon: Users },
    { to: "/admin/auditoria", label: "Auditoria", icon: History },
  ];

  const NavItem = ({ to, icon: Icon, label, badge, exact }: { to: string; icon: any; label: string; badge?: number; exact?: boolean }) => {
    const active = exact ? pathname === to : pathname === to || pathname.startsWith(to + "/");
    return (
      <Link
        to={to}
        className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
          active
            ? "bg-primary/15 text-foreground shadow-inner"
            : "text-muted-foreground hover:text-foreground hover:bg-white/[0.04]"
        }`}
      >
        {active && <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-primary" />}
        <Icon className={`h-[18px] w-[18px] transition-colors ${active ? "text-primary" : ""}`} />
        <span className="flex-1">{label}</span>
        {badge ? (
          <span className="ml-auto rounded-full bg-status-late text-white text-[10px] px-1.5 py-0.5 font-bold min-w-[20px] text-center leading-5">
            {badge > 99 ? "99+" : badge}
          </span>
        ) : null}
      </Link>
    );
  };

  const SidebarInner = (
    <>
      <div className="p-5 border-b border-border/50">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground shadow-lg shrink-0"
            style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}
          >
            <Shield className="h-4 w-4" />
          </div>
          <div className="flex flex-col leading-tight min-w-0">
            <span className="text-base font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
              PatioFlow
            </span>
            <span className="text-[10px] uppercase tracking-widest text-primary">
              Painel da plataforma
            </span>
          </div>
        </div>
        {me?.nome && (
          <div className="mt-3 px-0.5 flex items-center gap-2">
            <div className="h-7 w-7 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold shrink-0">
              {me.nome.charAt(0)}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-foreground/90 truncate">{me.nome}</div>
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider">super admin</div>
            </div>
          </div>
        )}
      </div>
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        <div className="px-3 pt-2 pb-1.5 text-[10px] uppercase tracking-[0.15em] text-muted-foreground/60 font-semibold">
          Plataforma
        </div>
        {NAV.map((n) => (
          <NavItem key={n.to} {...n} />
        ))}
      </nav>
      <div className="p-3 border-t border-border/50">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={signOut}
        >
          <LogOut className="h-4 w-4" /> Sair
        </Button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex w-full bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 border-r border-border/60 flex-col backdrop-blur-xl shrink-0" style={{ background: "var(--gradient-surface)" }}>
        {SidebarInner}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b border-border/60 bg-background/90 backdrop-blur-md">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-10 w-10">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64 flex flex-col" style={{ background: "var(--gradient-surface)" }}>
              {SidebarInner}
            </SheetContent>
          </Sheet>

          <div className="flex items-center gap-2">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg text-primary-foreground"
              style={{ background: "var(--gradient-primary)" }}
            >
              <Shield className="h-4 w-4" />
            </div>
            <span className="font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>Painel da plataforma</span>
          </div>

          <div className="h-10 w-10" />
        </header>

        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
