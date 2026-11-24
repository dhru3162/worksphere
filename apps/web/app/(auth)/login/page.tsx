import { redirect } from "next/navigation";
import { LoginScreen } from "../../../components/auth/login-screen";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; authError?: string }>;
}) {
  const params = await searchParams;
  if (params.view === "signup") redirect("/register");
  if (params.view === "reset") redirect("/forgot-password");
  return <LoginScreen authError={params.authError} />;
}
