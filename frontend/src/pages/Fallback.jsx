import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { MicInput } from "../components/MicInput";
import { OptionPicker } from "../components/OptionPicker";
import { useAuth } from "../hooks/AuthContext";
import { useCapture } from "../hooks/CaptureContext";
import { createComplaint } from "../services/api";

/** Shown only when Gemini cannot identify the issue (PRD §6.3). */
export default function Fallback() {
  const { capture, outcome, setOutcome } = useCapture();
  const { accessToken } = useAuth();
  const navigate = useNavigate();

  const [transcript, setTranscript] = useState("");
  const [option, setOption] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!capture || !outcome?.needsFallback) navigate("/", { replace: true });
  }, [capture, outcome, navigate]);

  if (!capture) return null;

  const ready = Boolean(option) || transcript.trim().length > 0;

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await createComplaint(accessToken, {
        ...capture,
        inputMethod: option ? "option" : "voice",
        option: option || undefined,
        description: option ? null : transcript.trim(),
      });
      setOutcome(result);
      navigate("/result", { replace: true });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <div className="shell">
      <h1 className="page-title">Help us identify the issue</h1>
      <p className="muted">
        The photo alone wasn&apos;t clear enough. Say what the problem is, or pick one from the list.
      </p>

      <div className="thumb-row">
        <img className="thumb-row__image" src={capture.previewUrl} alt="The photo you captured" />
        <div className="thumb-row__body grow">
          <MicInput onTranscript={setTranscript} disabled={busy} />
        </div>
      </div>

      <div className={`transcript ${transcript ? "" : "transcript--empty"}`} aria-live="polite">
        {transcript || "Your spoken description will appear here."}
      </div>

      <OptionPicker value={option} onChange={setOption} />

      {error ? (
        <p className="field__error" role="alert">
          {error}
        </p>
      ) : null}

      {!ready ? <p className="field__hint">Say or choose the issue first to submit.</p> : null}

      <div className="row">
        <button
          type="button"
          className="btn btn--secondary grow"
          onClick={() => navigate("/analysing")}
          disabled={busy}
        >
          Retry
        </button>
        <button type="button" className="btn btn--primary grow" onClick={submit} disabled={!ready || busy}>
          {busy ? <span className="btn__spinner" aria-hidden="true" /> : null}
          Submit
        </button>
      </div>
    </div>
  );
}
