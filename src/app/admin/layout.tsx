import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { authenticateToken, isAdminUser } from "@/server/auth";

export const instant = false;

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  const token = (await cookies()).get("buupass_session")?.value;
  const session = token ? authenticateToken(token) : null;
  if (!session || !isAdminUser(session.user)) redirect("/admin-login");
  return children;
}
