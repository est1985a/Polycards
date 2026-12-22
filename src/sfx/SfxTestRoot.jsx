import { Suspense, lazy } from "react";

// Loads the hidden sound-effects test page (/sfx-test) on demand, so the app never downloads it.
const SfxTestPage = lazy(() => import("./SfxTestPage.jsx"));

export default function SfxTestRoot() {
  return (
    <Suspense fallback={null}>
      <SfxTestPage />
    </Suspense>
  );
}
