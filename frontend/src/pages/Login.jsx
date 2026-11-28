import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Brand } from "../components/Brand";
import { useAuth } from "../hooks/AuthContext";
import { supabase } from "../services/supabase";

const COUNTRY_CODE = "+91";

function friendlyError(error) {
  const message = error?.message || "";
  if (error?.status === 429 || /rate|too many/i.test(message)) {
    return "Too many attempts. Wait a minute and try again.";
  }
  if (/invalid|phone/i.test(message)) {
    return "That mobile number can't receive a code. Check it and try again.";
  }
  if (/token|expired/i.test(message)) {
    return "That code isn't valid any more. Request a new one.";
  }
  return message || "Something went wrong. Try again.";
}

export default function Login() {
  const { configured, session } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);

  const digits = phone.replace(/\D/g, "").slice(0, 10);
  const phoneValid = digits.length === 10;
  const e164 = `${COUNTRY_CODE}${digits}`;

  useEffect(() => {
    if (session) navigate("/", { replace: true });
  }, [session, navigate]);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const sendCode = async (event) => {
    event?.preventDefault();
    if (!configured || !phoneValid || busy) return;
    setBusy("send");
    setError("");
    try {
      const { error: sendError } = await supabase.auth.signInWithOtp({ phone: e164 });
      if (sendError) throw sendError;
      setStep("code");
      setSeconds(30);
    } catch (sendFailure) {
      setError(friendlyError(sendFailure));
    } finally {
      setBusy(null);
    }
  };

  const verifyCode = async (event) => {
    event.preventDefault();
    if (!configured || code.length < 6 || busy) return;
    setBusy("verify");
    setError("");
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        phone: e164,
        token: code,
        type: "sms",
      });
      if (verifyError) throw verifyError;
    } catch (verifyFailure) {
      setError(friendlyError(verifyFailure));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="shell shell--centre">
      <div className="login">
        <Brand />
        <div>
          <h1 className="login__headline">Report a civic issue</h1>
          <p className="login__sub">Sign in with your mobile number to file and track complaints.</p>
        </div>

        {!configured ? (
          <p className="notice notice--amber">
            Sign-in isn&apos;t configured on this deployment. Add the Supabase URL and anon key to this
            app&apos;s environment variables.
          </p>
        ) : null}

        <form className="login__form" onSubmit={step === "phone" ? sendCode : verifyCode}>
          <div className="field">
            <label className="field__label" htmlFor="phone">
              Mobile number
            </label>
            <div className="input-group">
              <span className="input-group__prefix">{COUNTRY_CODE}</span>
              <input
                id="phone"
                className={`input ${phone && !phoneValid ? "input--invalid" : ""}`}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10-digit number"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                disabled={step === "code" || busy === "send"}
              />
            </div>
            {phone && !phoneValid ? (
              <p className="field__error">Enter your 10-digit mobile number.</p>
            ) : null}
          </div>

          {step === "phone" ? (
            <button
              type="submit"
              className="btn btn--primary btn--large btn--block"
              disabled={!configured || !phoneValid || busy === "send"}
            >
              {busy === "send" ? <span className="btn__spinner" aria-hidden="true" /> : null}
              Send OTP
            </button>
          ) : (
            <>
              <div className="field">
                <label className="field__label" htmlFor="otp">
                  Enter the OTP sent to {COUNTRY_CODE} {digits}
                </label>
                <input
                  id="otp"
                  className="input input--otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                />
                {code.length > 0 && code.length < 6 ? (
                  <p className="field__hint">Enter the 6-digit code.</p>
                ) : null}
              </div>

              <button
                type="submit"
                className="btn btn--primary btn--large btn--block"
                disabled={!configured || code.length < 6 || busy === "verify"}
              >
                {busy === "verify" ? <span className="btn__spinner" aria-hidden="true" /> : null}
                Verify and continue
              </button>

              <div className="login__resend">
                {seconds > 0 ? (
                  <span>
                    Resend in 0:{String(seconds).padStart(2, "0")}
                  </span>
                ) : (
                  <button type="button" className="btn btn--text" onClick={sendCode} disabled={busy === "send"}>
                    Resend OTP
                  </button>
                )}
              </div>

              <button
                type="button"
                className="btn btn--text"
                onClick={() => {
                  setStep("phone");
                  setCode("");
                  setError("");
                }}
              >
                Change number
              </button>
            </>
          )}

          {error ? (
            <p className="field__error" role="alert">
              {error}
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}
