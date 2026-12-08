import { cn } from "@/lib/utils";

interface PatioFlowLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  subtitle?: string;
  className?: string;
}

export function PatioFlowLogo({
  size = "md",
  showText = true,
  subtitle,
  className,
}: PatioFlowLogoProps) {
  const iconBox =
    size === "sm"
      ? "h-8 w-8"
      : size === "lg"
        ? "h-11 w-11"
        : "h-9 w-9";
  const titleSize =
    size === "sm"
      ? "text-base"
      : size === "lg"
        ? "text-2xl"
        : "text-[17px]";

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn(iconBox, "shrink-0")}
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="8" fill="#111622" />
        <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="7.25" stroke="#2A3447" strokeWidth="1.5" />
        <path
          d="M10 26V10H18.5C22.09 10 25 12.69 25 16C25 19.31 22.09 22 18.5 22H13.5"
          stroke="#F4F6FA"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18.5 26L23.5 22L27 26"
          stroke="#3B82F6"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="18.5" cy="16" r="2.2" fill="#F59E0B" />
      </svg>
      {showText && (
        <div className="flex flex-col leading-none min-w-0">
          <span
            className={cn("font-bold tracking-tight text-foreground", titleSize)}
            style={{ fontFamily: "Sora, sans-serif" }}
          >
            Patio<span className="text-primary">Flow</span>
          </span>
          {subtitle && (
            <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
