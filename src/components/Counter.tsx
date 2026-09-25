import { Minus, Plus } from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

interface CounterProps {
  count: number;
  onIncrement: () => void;
  onDecrement: () => void;
  onMax: (value: number) => void;
  min: number;
  max: number;
  disabled?: boolean;
  fullWidthOnMobile?: boolean; // stretch to fill the row below the sm breakpoint
}

const Counter: React.FC<CounterProps> = ({
  count,
  onIncrement,
  onDecrement,
  onMax,
  min,
  max,
  disabled = false,
  fullWidthOnMobile = false,
}) => {
  const buttonSize = fullWidthOnMobile && "h-12 w-16 sm:h-9 sm:w-auto";

  return (
    <div
      className={cn(
        "relative flex items-center gap-x-2 border-(length:--border-width) border-border rounded-md",
        fullWidthOnMobile && "w-full sm:w-auto",
        "tl-counter-root",
      )}
    >
      {/* Decrement button */}
      <Button
        onClick={onDecrement}
        variant="secondary"
        disabled={count <= min || disabled} // Disable button if count reaches min
        className={cn(
          "rounded-r-none disabled:cursor-not-allowed",
          buttonSize,
          "tl-counter-decrement-button",
        )}
      >
        <Minus className="stroke-secondary-foreground stroke-4 size-4 tl-counter-minus-icon" />
      </Button>

      {/* Display current count */}
      <div
        className={cn(
          "flex items-center justify-center text-xl text-foreground font-mono select-none",
          fullWidthOnMobile && "grow sm:grow-0",
          (max === 0 || disabled) && "opacity-50",
          "tl-counter-display",
        )}
      >
        {Math.max(count, 1).toString().padStart(2, "0")}
      </div>

      {/* Increment button */}
      <Button
        onClick={onIncrement}
        variant="secondary"
        disabled={count >= max || disabled} // Disable button if count reaches max
        className={cn(
          "rounded-l-none disabled:cursor-not-allowed",
          buttonSize,
          "tl-counter-increment-button",
        )}
      >
        <Plus className="stroke-secondary-foreground stroke-4 size-4 tl-counter-plus-icon" />
      </Button>
      <Button
        variant="link"
        className="absolute top-[105%] right-0.5 p-0 h-fit w-fit text-xs text-muted-foreground tl-counter-max-button"
        onClick={() => onMax(max)}
      >
        max
      </Button>
    </div>
  );
};

export default Counter;
