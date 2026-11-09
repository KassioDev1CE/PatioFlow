import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/r/$placa")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Consulta pela placa — PatioFlow" },
      { property: "og:description", content: "Consulte o status do seu veículo pela placa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Consulta pela placa — PatioFlow" },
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