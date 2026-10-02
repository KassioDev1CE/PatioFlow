import { createFileRoute, Outlet, redirect, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Wrench, LayoutDashboard, Users, Wallet, Plus, LogOut, BarChart3, Bell, Package, Menu, UserCog, Shield, CalendarCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useState, useEffect } from "react";
import { useSession } from "@/lib/session";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: me } = useSession();
  const role = me?.role ?? "mecanico";
  const isMecanico = role === "mecanico";
  const isSuperAdmin = role === "super_admin";
  const isOwnerLike = role === "owner" || role === "atendente";

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const { data: alertasCount = 0 } = useQuery({
    queryKey: ["alertas-estoque-count"],
    queryFn: async () => {
      const { count } = await supabase.from("alertas_estoque").select("id", { count: "exact", head: true }).eq("lido", false);
      return count ?? 0;
    },
    refetchInterval: 30000,
  });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const NavItem = ({ to, icon: Icon, label, badge }: { to: string; icon: any; label: string; badge?: number }) => {
    const active = pathname === to || pathname.startsWith(to + "/");
    return (
      <Link
        to={to}
        className={`group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-all ${
          active
            ? "bg-primary/15 text-foreground shadow-inner"
            : "text-muted-foreground hover:text-foreground hover:bg-white/[0.03]"
        }`}
      >
        {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-primary" />}
        <Icon className={`h-4 w-4 ${active ? "text-primary" : ""}`} />
        <span className="flex-1">{label}</span>
        {badge ? (
          <span className="ml-auto rounded-full bg-status-late text-white text-[10px] px-1.5 py-0.5 font-semibold min-w-[18px] text-center">
            {badge}
          </span>
        ) : null}
      </Link>
    );
  };

  const SidebarInner = (
    <>
      <div className="p-5 border-b border-border/60">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground shadow-lg"
            style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}
          >
            <Wrench className="h-4.5 w-4.5" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-base font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
              PatioFlow
            </span>
            <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
              {isSuperAdmin ? "Super Admin" : isMecanico ? "Área do mecânico" : "Gestão de pátio"}
            </span>
          </div>
        </div>
        {me?.nome && (
          <div className="mt-3 text-xs text-muted-foreground truncate">
            <span className="text-foreground/80 font-medium">{me.nome}</span>
            <span className="ml-1 opacity-60">· {role}</span>
          </div>
        )}
      </div>
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {isSuperAdmin ? (
          <>
            <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-widest text-muted-foreground/70">Sistema</div>
            <NavItem to="/admin" icon={Shield} label="Oficinas" />
          </>
        ) : (
          <>
            <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-widest text-muted-foreground/70">Operação</div>
            <NavItem to="/dashboard" icon={LayoutDashboard} label={isMecanico ? "Minhas OS" : "Pátio"} />
            {isOwnerLike && <NavItem to="/os/nova" icon={Plus} label="Nova OS" />}
            {isOwnerLike && <NavItem to="/clientes" icon={Users} label="Clientes" />}
            <NavItem to="/estoque" icon={Package} label="Estoque" badge={alertasCount} />
            {isOwnerLike && (
              <>
                <div className="px-3 pt-4 pb-1 text-[10px] uppercase tracking-widest text-muted-foreground/70">Gestão</div>
                <NavItem to="/financeiro" icon={Wallet} label="Financeiro" />
                <NavItem to="/agendamentos" icon={CalendarCheck} label="Agendamentos" />
                <NavItem to="/lembretes" icon={Bell} label="Lembretes" />
                <NavItem to="/relatorios" icon={BarChart3} label="Relatórios" />
              </>
            )}
            {role === "owner" && <NavItem to="/equipe" icon={UserCog} label="Equipe" />}
          </>
        )}
      </nav>
      <div className="p-3 border-t border-border/60">
        <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground" onClick={signOut}>
          <LogOut className="h-4 w-4" /> Sair
        </Button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex w-full">
      <aside className="hidden md:flex w-64 border-r border-border/60 flex-col backdrop-blur-xl" style={{ background: "var(--gradient-surface)" }}>
        {SidebarInner}
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b border-border/60 bg-background/80 backdrop-blur">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon"><Menu className="h-5 w-5" /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64 flex flex-col" style={{ background: "var(--gradient-surface)" }}>
              {SidebarInner}
            </SheetContent>
          </Sheet>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md text-primary-foreground" style={{ background: "var(--gradient-primary)" }}>
              <Wrench className="h-4 w-4" />
            </div>
            <span className="font-bold" style={{ fontFamily: "Sora, sans-serif" }}>PatioFlow</span>
          </div>
          <div className="w-9" />
        </header>
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}