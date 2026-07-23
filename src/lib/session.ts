import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Role = "owner" | "atendente" | "mecanico" | "super_admin";

export function useSession() {
  return useQuery({
    queryKey: ["session-me"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("id, nome, oficina_id").eq("id", u.user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", u.user.id),
      ]);
      const roleList = (roles ?? []).map((r: any) => r.role as Role);
      const primary: Role = roleList.includes("super_admin")
        ? "super_admin"
        : roleList.includes("owner")
        ? "owner"
        : roleList.includes("atendente")
        ? "atendente"
        : "mecanico";
      return {
        userId: u.user.id,
        nome: profile?.nome ?? u.user.email ?? "",
        oficinaId: profile?.oficina_id ?? null,
        roles: roleList,
        role: primary,
      };
    },
    staleTime: 60_000,
  });
}

export function saudacao() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}