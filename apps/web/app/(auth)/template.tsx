import type { ReactNode } from "react";
import { AuthRouteStage } from "../../components/auth/auth-route-stage";

export default function AuthenticationTemplate({
  children,
}: {
  children: ReactNode;
}) {
  return <AuthRouteStage>{children}</AuthRouteStage>;
}
