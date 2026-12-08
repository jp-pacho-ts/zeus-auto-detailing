import { permanentRedirect } from "next/navigation";
// The preview became the real homepage; keep old preview links working.
export default function LandingPreviewPage() {
  permanentRedirect("/");
}
