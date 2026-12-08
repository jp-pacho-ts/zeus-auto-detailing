import { permanentRedirect } from "next/navigation";
// Launched 2026-12-08: the preview moved to its public path; old links keep working.
export default async function ServicePreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  permanentRedirect(`/services/${encodeURIComponent((await params).slug)}`);
}
