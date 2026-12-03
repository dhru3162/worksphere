import { RegisterScreen } from "../../../components/auth/register-screen";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ authError?: string; email?: string }>;
}) {
  const params = await searchParams;
  return (
    <RegisterScreen authError={params.authError} initialEmail={params.email} />
  );
}
