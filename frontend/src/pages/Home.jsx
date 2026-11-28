import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, ChevronRight } from "lucide-react";

import { PriorityChip, StatusChip, TokenChip } from "../components/Chips";
import { ErrorState, LoadingState } from "../components/States";
import { useAuth } from "../hooks/AuthContext";
import { listComplaints } from "../services/api";
import { categoryLabel, daysPendingLabel, formatDate } from "../services/format";

export default function Home() {
  const { accessToken, tokenId } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading", complaints: [], error: null });

  const load = useCallback(async () => {
    if (!accessToken) return;
    setState((current) => ({ ...current, status: "loading", error: null }));
    try {
      const data = await listComplaints(accessToken);
      setState({ status: "ready", complaints: data.complaints ?? [], error: null });
    } catch (error) {
      setState({ status: "error", complaints: [], error: error.message });
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const last = state.complaints[0] ?? null;

  return (
    <div className="shell">
      <div className="greeting">
        <h1 className="greeting__title">Hello</h1>
        <TokenChip token={tokenId} />
      </div>

      <button type="button" className="cta-camera" onClick={() => navigate("/camera")}>
        <span className="cta-camera__icon" aria-hidden="true">
          <Camera size={28} strokeWidth={2} />
        </span>
        Report an issue
      </button>

      <section className="stack stack--tight" aria-label="Last complaint">
        <h2 className="card__title">Last complaint</h2>

        {state.status === "loading" ? <LoadingState lines={2} label="Loading your last complaint" /> : null}

        {state.status === "error" ? (
          <ErrorState message={state.error} onRetry={load} />
        ) : null}

        {state.status === "ready" && !last ? (
          <div className="card">
            <p className="muted">No complaints yet. Take a photo to report the first one.</p>
          </div>
        ) : null}

        {last ? (
          <button
            type="button"
            className="card card--button"
            onClick={() => navigate(`/history/${last.id}`)}
          >
            <div className="card__row">
              <span className="card__title">{categoryLabel(last.category)}</span>
              <StatusChip status={last.status} />
            </div>
            <div className="chip-row mt-1">
              <PriorityChip priority={last.priority} />
              <span className="muted">{last.reference}</span>
            </div>
            <p className="muted mt-1">
              {formatDate(last.created_at)} · {daysPendingLabel(last.days_pending, last.status)}
            </p>
          </button>
        ) : null}
      </section>

      <button type="button" className="link-row" onClick={() => navigate("/history")}>
        <span>View all my complaints</span>
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
