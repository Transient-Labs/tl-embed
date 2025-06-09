import { cn } from "@/lib/utils";
import { ReactNode } from "react";

export const Title2 = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  return (
    <h2
      className={cn(
        "scroll-m-20 text-3xl font-semibold tracking-tight text-foreground",
        "tl-title-2",
        className
      )}
    >
      {children}
    </h2>
  );
};

export const Title3 = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  return (
    <h3
      className={cn(
        "scroll-m-20 text-2xl font-semibold tracking-tight text-foreground",
        "tl-title-3",
        className
      )}
    >
      {children}
    </h3>
  );
};

export const Title4 = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  return (
    <h4
      className={cn(
        "scroll-m-20 text-xl font-semibold tracking-tight text-foreground",
        "tl-title-4",
        className
      )}
    >
      {children}
    </h4>
  );
};

export const Paragraph = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  return (
    <p className={cn("text-foreground", "tl-paragraph", className)}>
      {children}
    </p>
  );
};

export const Caption = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  return (
    <p
      className={cn(
        "text-xs font-medium leading-none text-foreground",
        "tl-caption",
        className
      )}
    >
      {children}
    </p>
  );
};
