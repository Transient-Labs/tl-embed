import { Caption } from "@/components/ui/typography";
import { SquareArrowUpRightIcon } from "lucide-react";

export const PendingPaymentNotice = ({ url }: { url: string }) => (
  <Caption className="text-muted-foreground text-center leading-normal tl-mint-pending-payment-text">
    Your previous payment is still processing, minting is paused until it
    settles.{" "}
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-x-1 underline underline-offset-2 tl-mint-pending-payment-link"
    >
      Track it
      <SquareArrowUpRightIcon className="size-3" />
    </a>
  </Caption>
);
