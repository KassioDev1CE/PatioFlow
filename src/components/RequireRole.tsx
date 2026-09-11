import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useSession, type Role } from "@/lib/session";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RequireRole({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { data: me, isLoading } = useSession();

  if (isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Carregando...</div>;
  }

  const role = me?.role;
  const permitido = !!role && (allow.includes(role) || role === "super_admin");

  if (!permitido) {
    return (
      <div className="p-6 max-w-md">
        <div className="rounded-lg border border-border/60 p-6 text-center space-y-3">
          <ShieldAlert className="h-8 w-8 mx-auto text-status-late" />
          <h1 className="text-xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>Acesso restrito</h1>
          <p className="text-sm text-muted-foreground">
            Seu perfil não tem permissão para abrir esta área. Fale com o dono da oficina.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard">Voltar para o pátio</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
