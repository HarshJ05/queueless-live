import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Sign in · QueueLess Live" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <main className="page"><AuthForm mode="login" next={next} /></main>;
}
