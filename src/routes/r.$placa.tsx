import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/r/$placa")({
  head: () => ({
    meta: [
      { title: "Acompanhar serviço — PatioFlow" },
      { name: "description", content: "Consulte o status do seu veículo pela placa." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RedirectShort,
});

function RedirectShort() {
  const { placa } = Route.useParams();
  return <Navigate to="/acompanhar" search={{ placa: placa.toUpperCase() } as any} replace />;
}