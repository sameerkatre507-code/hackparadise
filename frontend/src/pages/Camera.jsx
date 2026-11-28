import { useNavigate } from "react-router-dom";

import { CameraCapture } from "../components/CameraCapture";
import { useCapture } from "../hooks/CaptureContext";

export default function CameraPage() {
  const navigate = useNavigate();
  const { startCapture, reset } = useCapture();

  const handleCaptured = (capture) => {
    startCapture(capture);
    navigate("/analysing");
  };

  return (
    <div className="shell shell--flush">
      <CameraCapture
        onCaptured={handleCaptured}
        onBack={() => {
          reset();
          navigate("/");
        }}
      />
    </div>
  );
}
