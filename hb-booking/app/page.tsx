import { redirect } from "next/navigation";

// Members live under /m and staff under /s.
export default function Root() {
  redirect("/m");
}
