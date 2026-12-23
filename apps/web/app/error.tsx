"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1 role="alert">Couldn’t display the sample workspace</h1>
      <button className="link" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
