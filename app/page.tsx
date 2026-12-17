import { redirect } from "next/navigation";
import AuthForm from "./ui/auth-form";

export default function HomePage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    redirect("/preview/index.html");
  }
  return <AuthForm />;
}
