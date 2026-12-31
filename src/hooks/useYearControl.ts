// Uses the shared timeline bounds to clamp the selected year.
import { useEffect, useState } from "react";
import { DEFAULT_YEAR, MAX_YEAR, MIN_YEAR } from "../config/timeline";

export function useYearControl(initialYear = DEFAULT_YEAR) {
  const [yearCE, setYearCE] = useState(initialYear);
  const [yearInput, setYearInput] = useState(String(initialYear));

  useEffect(() => {
    setYearInput(String(Math.round(yearCE)));
  }, [yearCE]);

  const setYear = (year: number) => {
    const clamped = Math.max(MIN_YEAR, Math.min(MAX_YEAR, year));
    setYearCE(clamped);
    setYearInput(String(clamped));
  };

  const commitYearInput = () => {
    const value = parseInt(yearInput, 10);
    if (!isNaN(value)) {
      setYear(value);
      return;
    }
    setYearInput(String(Math.round(yearCE)));
  };

  return {
    yearCE,
    yearInput,
    setYearCE,
    setYearInput,
    setYear,
    commitYearInput,
  };
}
