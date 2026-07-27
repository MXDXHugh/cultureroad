import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export default async function DashboardIndex() {
  const user = await requireUser("/dashboard");
  redirect(`/dashboard/${user.role}`);
}
