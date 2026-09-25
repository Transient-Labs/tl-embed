import dayjs from "dayjs";
import duration from "dayjs/plugin/duration";
import { useEffect, useState } from "react";
import { Caption, Title4 } from "./ui/typography";

dayjs.extend(duration);

export const Countdown = ({ endTime }: { endTime: number | null }) => {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    if (!endTime) return;

    const update = () =>
      setTime(() => {
        const diff = dayjs.duration(dayjs(endTime * 1000).diff(dayjs())); // endTime is in seconds
        const n = (v: number) => v.toString().padStart(2, "0");

        if (diff.asSeconds() <= 0) {
          clearInterval(tm);
          return null;
        }

        return [
          n(diff.days()),
          "d ",
          n(diff.hours()),
          "h ",
          n(diff.minutes()),
          "m ",
          n(diff.seconds()),
          "s",
        ].join("");
      });

    const tm = setInterval(update, 1000);
    update();

    return () => clearInterval(tm);
  }, [endTime]);

  if (!endTime) return null;

  return time || "00d 00h 00m 00s";
};

export const CountdownTimer = ({
  label,
  endTime,
}: {
  label: string;
  endTime: number | null;
}) => (
  <div className="p-4 mt-2 border-(length:--border-width) border-input rounded-lg w-full sm:w-[28rem] max-w-full bg-background tl-countdown-root">
    <div className="w-full flex justify-between items-center tl-countdown-text-group">
      <Caption className="tl-countdown-label">{label}</Caption>
      <Title4 className="font-mono tl-countdown-time">
        <Countdown endTime={endTime} />
      </Title4>
    </div>
  </div>
);
