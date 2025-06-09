import { LoaderCircleIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import { Paragraph } from "./ui/typography";

export const TransactingDialog = ({
  transacting,
}: {
  transacting: boolean;
}) => (
  <AlertDialog open={transacting}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle className="hidden tl-tx-dialog-title">
          Please Wait
        </AlertDialogTitle>
      </AlertDialogHeader>
      <div className="w-full flex flex-col justify-center items-center gap-y-4 tl-tx-dialog-root">
        <LoaderCircleIcon className="animate-spin size-20 tl-tx-dialog-spinner" />
        <Paragraph className="tl-tx-dialog-text">
          Transaction pending...
        </Paragraph>
      </div>
    </AlertDialogContent>
  </AlertDialog>
);
