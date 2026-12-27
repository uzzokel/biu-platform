"use client";

import React, { useEffect, useState } from "react";

interface LiveTimerProps {
  targetDate?: string;
  label?: string;
  completedText?: string;
}

const DEFAULT_TARGET_DATE = "2027-03-01T09:00:00";

export default function LiveTimer({
  targetDate = DEFAULT_TARGET_DATE,
  label = "Next TIIU Briefing:",
  completedText = "LIVE",
}: LiveTimerProps) {
  const [timeLeft, setTimeLeft] = useState<string | null>(null);

  useEffect(() => {
    const targetMs = new Date(targetDate).getTime();

    function calculateTimeLeft() {
      if (Number.isNaN(targetMs)) {
        setTimeLeft("INVALID DATE");
        return;
      }

      const difference = targetMs - Date.now();
      if (difference <= 0) {
        setTimeLeft(completedText);
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((difference / (1000 * 60)) % 60);
      const seconds = Math.floor((difference / 1000) % 60);

      const pad = (num: number) => String(num).padStart(2, "0");
      setTimeLeft(`${days}d : ${pad(hours)}h : ${pad(minutes)}m : ${pad(seconds)}s`);
    }

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, [targetDate, completedText]);

  if (!timeLeft) {
    return (
      <div className="flex items-center gap-2 font-mono text-sm uppercase tracking-wider text-slate-300 animate-pulse">
        <span>Calculating schedule...</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 rounded-full border border-[#16a34a]/40 bg-[#020617]/80 px-3.5 py-1.5 font-mono text-sm uppercase tracking-wider text-[#dcfce7]">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4ade80] opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#16a34a]" />
      </span>
      <span>
        {label} <strong className="font-semibold text-white">{timeLeft}</strong>
      </span>
    </div>
  );
}
