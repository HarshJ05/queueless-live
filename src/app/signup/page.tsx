import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Create account · QueueLess Live" };

export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <main className="page"><AuthForm mode="signup" next={next} /></main>;
}
