import { cn } from "@/lib/utils";
import { ReactNode } from "react";

export const Wrapper = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "p-4 border-(length:--border-width) border-border rounded-lg w-full sm:w-[28rem] max-w-full bg-background flex flex-col gap-y-4 tl-wrapper",
      className
    )}
  >
    {children}
  </div>
);
