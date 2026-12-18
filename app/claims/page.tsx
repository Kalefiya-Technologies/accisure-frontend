import { redirect } from "next/navigation";

/** Staff claims work happens on the Nest-backed CRM queue (`/claims/list`). */
export default function ClaimsPageRedirect() {
  redirect("/claims/list");
}