import dayjs from "dayjs";
import duration from "dayjs/plugin/duration";
import { useEffect, useState } from "react";

dayjs.extend(duration);

export const Countdown = ({ endTime }: { endTime: number | null }) => {
  if (!endTime) return null;

  const [time, setTime] = useState<string>(() => null!);

  useEffect(() => {
    let tm: NodeJS.Timeout;

    const update = () =>
      setTime((): any => {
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

    update();
    tm = setInterval(update, 1000);

    return () => clearInterval(tm);
  }, [endTime]);

  return time || "00d 00h 00m 00s";
};
