import { match } from "ts-pattern";
import { useWidgetGet } from "@/api/hooks/useWidgetGet";
import { explain } from "@/app/explain";

export const Widget = () => {
  const widget = useWidgetGet();

  return match(widget)
    .with({ status: "pending" }, () => <p>Counting.</p>)
    .with({ status: "ok" }, ({ value }) => (
      <p>
        {value.folders} folders, {value.quotes} quotes
      </p>
    ))
    .otherwise((problem) => <p role="alert">{explain(problem)}</p>);
};
