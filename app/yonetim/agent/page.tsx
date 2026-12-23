import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function TaurusAgentRedirectPage() {
  redirect("/?focus=agent");
}
