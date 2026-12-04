import type { Metadata } from "next";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Belépés · Garas" };

export default function SignInPage() {
  return <SignInForm />;
}
