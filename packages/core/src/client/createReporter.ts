import { reportToConsole } from "src/client/reportToConsole";

type Report = (error: unknown, place: { operation: string }) => void;

/** Tells the app what has broken in it. When that breaks as well, the console hears of both. */
export const createReporter =
  (report: Report): Report =>
  (error, place) => {
    try {
      report(error, place);
    } catch (another) {
      reportToConsole(error, place);
      reportToConsole(another, place);
    }
  };
