import { createFileRoute, Outlet, redirect, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { LayoutDashboard, Users, Wallet, Plus, LogOut, BarChart3, Bell, Package, Menu, UserCog, Shield, CalendarCheck, Receipt, ShoppingCart, FileText, History } from "lucide-react";
import { PatioFlowLogo } from "@/components/PatioFlowLogo";
import { ThemeToggle } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useState, useEffect } from "react";
import { useSession } from "@/lib/session";
import { myChargesOptions, resumoAssinatura } from "@/lib/platform-billing";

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

  // Badge (sino) da assinatura: faturas pendentes da própria oficina (RLS restringe ao dono).
  const { data: minhasCobrancas = [] } = useQuery({ ...myChargesOptions, enabled: role === "owner" });
  const faturasPendentes = resumoAssinatura(minhasCobrancas).pendentes.length;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const roleLabel =
    role === "super_admin"
      ? "Super Admin"
      : role === "owner"
        ? "Proprietário"
        : role === "atendente"
          ? "Atendente"
          : "Mecânico";

  const pageMeta = (() => {
    if (pathname.startsWith("/os/nova")) return { title: "Nova Ordem de Serviço", group: "Operação" };
    if (pathname.startsWith("/os/")) return { title: "Detalhes da OS", group: "Operação" };
    if (pathname.startsWith("/dashboard")) return { title: isMecanico ? "Minhas OS" : "Painel do Pátio", group: "Operação" };
    if (pathname.startsWith("/clientes")) return { title: "Clientes & Veículos", group: "Operação" };
    if (pathname.startsWith("/prontuario")) return { title: "Prontuário de Veículos", group: "Operação" };
    if (pathname.startsWith("/estoque")) return { title: "Controle de Estoque", group: "Operação" };
    if (pathname.startsWith("/pdv")) return { title: "PDV · Venda de Balcão", group: "Operação" };
    if (pathname.startsWith("/financeiro")) return { title: "Financeiro", group: "Gestão" };
    if (pathname.startsWith("/notas-fiscais")) return { title: "Notas Fiscais", group: "Gestão" };
    if (pathname.startsWith("/agendamentos")) return { title: "Agendamentos", group: "Gestão" };
    if (pathname.startsWith("/lembretes")) return { title: "Lembretes", group: "Gestão" };
    if (pathname.startsWith("/relatorios")) return { title: "Relatórios", group: "Gestão" };
    if (pathname.startsWith("/equipe")) return { title: "Equipe", group: "Configurações" };
    if (pathname.startsWith("/assinatura")) return { title: "Assinatura", group: "Configurações" };
    if (pathname.startsWith("/admin")) return { title: "Administração", group: "Plataforma" };
    return { title: "PatioFlow", group: "Sistema" };
  })();

  const NavItem = ({ to, icon: Icon, label, badge }: { to: string; icon: any; label: string; badge?: number }) => {
    const active = pathname === to || pathname.startsWith(to + "/");
    return (
      <Link
        to={to}
        className={`group relative flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
          active
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground/75 hover:text-sidebar-foreground hover:bg-hover-surface"
        }`}
      >
        {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-primary" />}
        <Icon className={`h-4 w-4 transition-colors ${active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}`} />
        <span className="flex-1 truncate">{label}</span>
        {badge ? (
          <span className="ml-auto rounded-full bg-status-late text-white text-[10px] px-1.5 py-0.5 font-bold min-w-[20px] text-center leading-4 tabular-nums">
            {badge > 99 ? "99+" : badge}
          </span>
        ) : null}
      </Link>
    );
  };

  const SidebarSectionLabel = ({ children }: { children: React.ReactNode }) => (
    <div className="px-3 pt-5 pb-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground/60 font-semibold">
      {children}
    </div>
  );

  const SidebarInner = (
    <>
      <div className="px-4 py-4 border-b border-sidebar-border">
        <Link to="/dashboard" className="block">
          <PatioFlowLogo
            size="md"
            subtitle={isSuperAdmin ? "Super Admin" : isMecanico ? "Área do mecânico" : "Gestão de oficina"}
          />
        </Link>
        {me?.nome && (
          <div className="mt-4 px-2.5 py-2 rounded-md bg-card border border-border flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-primary/15 border border-primary/25 flex items-center justify-center text-primary text-xs font-bold shrink-0">
              {me.nome.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium text-foreground truncate">{me.nome}</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{roleLabel}</div>
            </div>
          </div>
        )}
      </div>
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {isSuperAdmin ? (
          <>
            <SidebarSectionLabel>Plataforma</SidebarSectionLabel>
            <NavItem to="/admin" icon={Shield} label="Painel da plataforma" />
          </>
        ) : (
          <>
            <SidebarSectionLabel>Operação</SidebarSectionLabel>
            <NavItem to="/dashboard" icon={LayoutDashboard} label={isMecanico ? "Minhas OS" : "Pátio"} />
            {isOwnerLike && <NavItem to="/os/nova" icon={Plus} label="Nova OS" />}
            {isOwnerLike && <NavItem to="/clientes" icon={Users} label="Clientes" />}
            <NavItem to="/prontuario" icon={History} label="Prontuário" />
            <NavItem to="/estoque" icon={Package} label="Estoque" badge={alertasCount} />
            {isOwnerLike && <NavItem to="/pdv" icon={ShoppingCart} label="PDV" />}
            {isOwnerLike && (
              <>
                <SidebarSectionLabel>Gestão</SidebarSectionLabel>
                <NavItem to="/financeiro" icon={Wallet} label="Financeiro" />
                <NavItem to="/notas-fiscais" icon={FileText} label="Notas Fiscais" />
                <NavItem to="/agendamentos" icon={CalendarCheck} label="Agendamentos" />
                <NavItem to="/lembretes" icon={Bell} label="Lembretes" />
                <NavItem to="/relatorios" icon={BarChart3} label="Relatórios" />
              </>
            )}
            {role === "owner" && (
              <>
                <SidebarSectionLabel>Oficina</SidebarSectionLabel>
                <NavItem to="/equipe" icon={UserCog} label="Equipe" />
                <NavItem to="/assinatura" icon={Receipt} label="Assinatura" badge={faturasPendentes} />
              </>
            )}
          </>
        )}
      </nav>
      <div className="p-3 border-t border-border/50">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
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
      <aside className="hidden md:flex w-64 border-r border-border/60 flex-col backdrop-blur-xl shrink-0 sticky top-0 h-screen" style={{ background: "var(--gradient-surface)" }}>
        {SidebarInner}
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop top bar */}
        <header className="hidden md:flex sticky top-0 z-20 items-center justify-between px-8 py-3 border-b border-border/50 bg-background/75 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="uppercase tracking-widest text-muted-foreground/70">{pageMeta.group}</span>
            <span>/</span>
            <span className="font-medium text-foreground">{pageMeta.title}</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {isOwnerLike && !pathname.startsWith("/os/nova") && (
              <Button asChild size="sm" className="shadow-sm">
                <Link to="/os/nova">
                  <Plus className="h-4 w-4 mr-1.5" /> Nova OS
                </Link>
              </Button>
            )}
          </div>
        </header>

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

          {/* Mobile logo */}
          <PatioFlowLogo size="sm" />

          <div className="flex items-center gap-1.5">
            <ThemeToggle className="h-9 w-9" />
            {isOwnerLike && (
              <Button asChild size="icon" variant="outline" className="h-9 w-9">
                <Link to="/os/nova" aria-label="Nova OS">
                  <Plus className="h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
