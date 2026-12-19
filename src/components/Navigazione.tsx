"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const VOCI = [
  { href: "/", icona: "🏆", nome: "Home" },
  { href: "/gazzetta", icona: "📰", nome: "Gazzetta" },
  { href: "/squadre", icona: "🛡️", nome: "Squadre" },
  { href: "/giocatori", icona: "🔎", nome: "Giocatori" },
  { href: "/mercato", icona: "🔁", nome: "Mercato" },
  { href: "/calendario", icona: "📅", nome: "Calendario" },
  { href: "/area", icona: "👤", nome: "Area" },
];

export function Navigazione() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-800 bg-slate-950/95 backdrop-blur">
      <ul className="mx-auto grid max-w-3xl grid-cols-7">
        {VOCI.map((v) => {
          const attiva = v.href === "/" ? path === "/" : path.startsWith(v.href) || (v.href === "/area" && path.startsWith("/accedi"));
          return (
            <li key={v.href}>
              <Link href={v.href} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] ${attiva ? "text-sky-300" : "text-slate-400"}`}>
                <span className="text-lg leading-none">{v.icona}</span>
                {v.nome}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
