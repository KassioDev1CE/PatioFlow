import { cn } from "@/lib/utils";

interface VehiclePlateProps {
  placa?: string | null;
  size?: "sm" | "md";
  className?: string;
}

export function VehiclePlate({ placa, size = "sm", className }: VehiclePlateProps) {
  const value = (placa ?? "SEM PLACA").toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex flex-col overflow-hidden rounded-[5px] border border-slate-300 bg-white text-slate-900 dark:border-white/15 dark:bg-[#151922] dark:text-slate-100 shadow-xs shrink-0",
        className,
      )}
    >
      <span className="h-[3.5px] w-full bg-[#1D4ED8] dark:bg-[#2563EB]" />
      <span
        className={cn(
          "font-mono font-bold tracking-[0.08em] leading-none tabular-nums",
          size === "md" ? "px-2.5 py-1 text-sm" : "px-2 py-1 text-[11px]",
        )}
      >
        {value}
      </span>
    </span>
  );
}
