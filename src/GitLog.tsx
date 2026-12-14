import { useEffect, useRef, useState } from "react";
import { github } from "./data";

type Day = { date: string; count: number; level: number };
type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; days: Day[]; total: number };

export default function GitLog() {
  const [state, setState] = useState<State>({ status: "loading" });
  const heatmap = useRef<HTMLElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    // Public, CORS-enabled mirror of the GitHub contribution calendar.
    fetch("https://github-contributions-api.jogruber.de/v4/Tousifrahmananto?y=last", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then(
        (data) => setState({ status: "ready", days: data.contributions ?? [], total: data.total?.lastYear ?? 0 }),
        () => controller.signal.aborted || setState({ status: "error" }),
      );
    return () => controller.abort();
  }, []);
  // On narrow screens the year overflows; start the scroll at today, not last December.
  useEffect(() => { heatmap.current?.scrollTo({ left: heatmap.current.scrollWidth }); }, [state]);

  return (
    <section id="log" className="log section-shell" aria-labelledby="log-title">
      <p className="cmd" aria-hidden="true">git log --graph --since="1 year ago"</p>
      <h2 id="log-title">What I pushed lately.</h2>
      <p className="section-intro">Pulled live from GitHub every time this page loads. No commits were harmed.</p>
      {state.status === "loading" && <p className="log-status" role="status">Fetching origin<span className="dots" aria-hidden="true" /></p>}
      {state.status === "error" && (
        <p className="log-status is-error" role="status">
          fatal: GitHub didn’t answer.{" "}
          <a href={github} target="_blank" rel="noreferrer">See my activity on GitHub instead</a>
        </p>
      )}
      {state.status === "ready" && (
        <figure className="heatmap" ref={heatmap}>
          <div className="heatmap-grid" role="img" aria-label={`${state.total} GitHub contributions in the last year`}>
            {state.days.map((day) => <span key={day.date} data-level={day.level} title={`${day.count} on ${day.date}`} />)}
          </div>
          <figcaption>
            <span><strong>{state.total}</strong> contributions in the last year</span>
            <a href={github} target="_blank" rel="noreferrer">github.com/Tousifrahmananto</a>
          </figcaption>
        </figure>
      )}
    </section>
  );
}
