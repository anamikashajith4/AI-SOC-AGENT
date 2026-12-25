import { Compass } from "lucide-react";
import { useNavigate } from "react-router-dom";
import EmptyState from "../components/EmptyState.jsx";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="glass" style={{ marginTop: 40 }}>
      <EmptyState
        Icon={Compass}
        title="Page not found"
        text="The page you opened doesn't exist, or you don't have access to it."
        action={<button className="btn primary" style={{ marginTop: 14 }} onClick={() => navigate("/")}>Back to Overview</button>}
      />
    </div>
  );
}