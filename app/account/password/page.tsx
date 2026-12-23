import { redirect } from "next/navigation";
import { signInUrl } from "@/lib/account-navigation";

/** Reset e-mails sent before the dialog existed lead here. */
export default function PasswordPage() { redirect(signInUrl("/", "password")); }
