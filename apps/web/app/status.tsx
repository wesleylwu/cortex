import { useSyncExternalStore } from "react";
import { CircleCheck, WifiOff } from "lucide-react";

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

export function EmptyFolder() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 64"
      style={{ width: 96, height: 64 }}
    >
      <path fill="#e86a6a" d="M10 16q0-5 5-5h22l8 8h32q5 0 5 5v30H10Z" />
      <path fill="#ede9fe" stroke="#7953cd" d="m24 11 44-6 6 42-44 6z" />
      <path stroke="#7953cd" strokeWidth="2" d="m33 19 26-4m-25 11 19-3" />
      <path
        fill="#fdecec"
        stroke="#d95353"
        d="M10 54l6-23q1-4 6-4h63q4 0 3 4l-6 23q-1 4-6 4H15q-5 0-5-4Z"
      />
    </svg>
  );
}

export function GuideSkeleton() {
  return (
    <div role="status" className="grid gap-4 p-4">
      Loading guides…
      <div aria-hidden className="grid gap-4">
        <div className="skeleton w-2/3" />
        <div className="skeleton" />
        <div className="skeleton w-1/2" />
      </div>
    </div>
  );
}

export function Notice({
  message,
  success,
}: {
  message: string;
  success: boolean;
}) {
  if (!message) return null;
  return (
    <p role="status" className="flex items-center gap-2">
      {success && <CircleCheck aria-hidden />}
      {message}
    </p>
  );
}
