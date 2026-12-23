import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribe(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}
export function OfflineNotice() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return online ? null : (
    <p className="flex items-center gap-2 mb-4" role="status">
      <WifiOff />
      Offline · Sample guides are still available.
    </p>
  );
}
