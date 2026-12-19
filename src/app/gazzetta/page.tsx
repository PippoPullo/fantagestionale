import { Suspense } from "react";
import { Caricamento, Pagina } from "@/components/ui";
import Gazzetta from "@/components/Gazzetta";

export const metadata = { title: "Il Gazzetta del Bruco" };

async function Edizione({ searchParams }: { searchParams: Promise<{ g?: string }> }) {
  const { g } = await searchParams;
  return <Gazzetta giornata={g ? Number(g) : undefined} />;
}

export default function PaginaGazzetta({ searchParams }: { searchParams: Promise<{ g?: string }> }) {
  return (
    <Pagina titolo="📰 Il Gazzetta del Bruco" sotto="Il giornale della lega: articoli inventati, risultati veri">
      <Suspense fallback={<Caricamento />}>
        <Edizione searchParams={searchParams} />
      </Suspense>
    </Pagina>
  );
}
