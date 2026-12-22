import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { startAnalytics } from "../../utils/analytics";

// Starts Google Analytics on the first shop page (the admin is never tracked).
export default function Analytics() {
  const { pathname } = useLocation();
  useEffect(() => {
    startAnalytics();
  }, [pathname]);
  return null;
}
