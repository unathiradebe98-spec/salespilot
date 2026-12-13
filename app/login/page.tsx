import type { Metadata } from "next";
import AuthForm from "@/app/ui/auth-form";

export const metadata: Metadata = {
  title: "Sign in or get started | Narwhal",
  description: "Sign in to your Narwhal workspace or create a new business account.",
};

export default function LoginPage() {
  return <AuthForm />;
}
