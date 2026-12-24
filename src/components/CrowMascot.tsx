import Image from "next/image";
import { cn } from "@/lib/utils";

interface CrowMascotProps {
  className?: string;
  size?: number;
}

/** CrowFlow transparent mascot logo served from /public/logo.png. */
export function CrowMascot({ className, size = 36 }: CrowMascotProps) {
  return (
    <Image
      src="/logo.png"
      alt="CrowFlow"
      width={size}
      height={size}
      unoptimized
      draggable={false}
      className={cn("shrink-0 select-none object-contain", className)}
    />
  );
}
