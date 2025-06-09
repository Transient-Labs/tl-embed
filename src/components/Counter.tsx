import { Minus, Plus } from "lucide-react";
import { Button } from "./ui/button";

interface CounterProps {
  count: number;
  onIncrement: () => void;
  onDecrement: () => void;
  onMax: (value: number) => void;
  min: number;
  max: number;
  disabled?: boolean;
}

const Counter: React.FC<CounterProps> = ({
  count,
  onIncrement,
  onDecrement,
  onMax,
  min,
  max,
  disabled = false,
}) => {
  return (
    <div className="relative flex items-center gap-x-2 border-(length:--border-width) border-border rounded-md tl-counter-root">
      {/* Decrement button */}
      <Button
        onClick={onDecrement}
        variant="secondary"
        disabled={count <= min || disabled} // Disable button if count reaches min
        className="rounded-r-none disabled:cursor-not-allowed tl-counter-decrement-button"
      >
        <Minus className="stroke-secondary-foreground stroke-4 size-4 tl-counter-minus-icon" />
      </Button>

      {/* Display current count */}
      <div
        className={`flex items-center justify-center text-xl text-foreground font-mono select-none ${
          max === 0 || disabled ? "opacity-50" : ""
        } tl-counter-display`}
      >
        {Math.max(count, 1).toString().padStart(2, "0")}
      </div>

      {/* Increment button */}
      <Button
        onClick={onIncrement}
        variant="secondary"
        disabled={count >= max || disabled} // Disable button if count reaches max
        className="rounded-l-none disabled:cursor-not-allowed tl-counter-increment-button"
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
