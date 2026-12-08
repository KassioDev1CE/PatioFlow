import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { PatioFlowLogo } from "@/components/PatioFlowLogo";
import { ThemeToggle } from "@/lib/theme";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Entrar — PatioFlow" },
      { property: "og:description", content: "Acesse o painel da sua oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Entrar — PatioFlow" },
      { name: "description", content: "Acesse o painel da sua oficina." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nome, setNome] = useState("");
  const [codigoConvite, setCodigoConvite] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
    });
  }, [navigate]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message);
    navigate({ to: "/dashboard" });
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    const codigo = codigoConvite.trim();
    if (!codigo) {
      return toast.error("Cadastro requer código de convite. Solicite ao dono da oficina.");
    }
    setLoading(true);

    const { data: check, error: checkError } = await supabase.rpc("validar_convite", { _codigo: codigo });
    const convite = Array.isArray(check) ? check[0] : null;
    if (checkError) {
      setLoading(false);
      return toast.error("Não foi possível validar o convite. Tente novamente.");
    }
    if (!convite?.valido) {
      setLoading(false);
      return toast.error(convite?.motivo ?? "Código de convite inválido.");
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          nome,
          codigo_convite: codigo,
        },
      },
    });
    setLoading(false);
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already registered") || msg.includes("already been registered")) {
        return toast.error("Este e-mail já possui conta. Use a aba Entrar.");
      }
      if (msg.includes("database error")) {
        return toast.error("Convite indisponível. Peça um novo código ao administrador.");
      }
      return toast.error(error.message);
    }

    const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
    if (loginError) {
      toast.success("Conta criada! Faça login para acessar a oficina.");
      return;
    }
    toast.success(`Bem-vindo à ${convite.oficina_nome}!`);
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center pb-4">
          <PatioFlowLogo size="lg" showText={false} className="mb-2" />
          <CardTitle className="text-2xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Patio<span className="text-primary">Flow</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">Acesso ao painel operacional da oficina</p>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="signin">
            <TabsList variant="pill" className="w-full">
              <TabsTrigger value="signin" className="flex-1">Entrar</TabsTrigger>
              <TabsTrigger value="signup" className="flex-1">Cadastrar</TabsTrigger>
            </TabsList>
            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-3 mt-4">
                <div><Label>E-mail</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div><Label>Senha</Label><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <Button type="submit" className="w-full" disabled={loading}>Entrar</Button>
              </form>
            </TabsContent>
            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-3 mt-4">
                <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
                  O cadastro é <strong className="text-foreground">exclusivo por convite</strong>. Peça ao dono da sua oficina um código de acesso.
                </div>
                <div><Label>Código de convite</Label><Input required value={codigoConvite} onChange={(e) => setCodigoConvite(e.target.value.toUpperCase())} placeholder="Ex: MEC-XXXXXX" /></div>
                <div><Label>Seu nome</Label><Input required value={nome} onChange={(e) => setNome(e.target.value)} /></div>
                <div><Label>E-mail</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div><Label>Senha</Label><Input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <Button type="submit" className="w-full" disabled={loading}>Criar conta</Button>
              </form>
            </TabsContent>
          </Tabs>
          <div className="mt-4 pt-4 border-t border-border flex flex-col gap-2 text-center text-xs">
            <Link to="/acompanhar" className="text-primary hover:underline font-medium">
              É cliente? Acompanhe sua OS pela placa →
            </Link>
            <Link to="/" className="text-muted-foreground hover:underline">← Voltar para a página inicial</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}