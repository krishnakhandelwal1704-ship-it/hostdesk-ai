"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { toast } from "sonner";
import { signIn } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

function getTargetRoute(email: string) {
  const lower = email.trim().toLowerCase();
  if (lower.startsWith("admin@")) return "/admin";
  if (lower.startsWith("agent@")) return "/agent";
  return "/tickets";
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    router.prefetch("/tickets");
    router.prefetch("/agent");
    router.prefetch("/admin");
  }, [router]);

  async function runLogin(targetEmail: string, targetPassword: string) {
    setFormError(null);
    setFieldErrors({});

    const cleanEmail = targetEmail.trim();
    const parsed = loginSchema.safeParse({
      email: cleanEmail,
      password: targetPassword,
    });

    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        email: f.email?.[0],
        password: f.password?.[0],
      });
      return;
    }

    setLoading(true);
    try {
      const res = await signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (res.error) {
        const msg = res.error.message || "Invalid email or password.";
        setFormError(msg);
        toast.error(msg);
        setLoading(false);
        return;
      }

      const targetUrl = getTargetRoute(parsed.data.email);
      toast.success("Signed in!");
      router.replace(targetUrl);
      router.refresh();
    } catch {
      setFormError("Unable to sign in right now. Please try again.");
      toast.error("Unable to sign in right now.");
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runLogin(email, password);
  }

  async function handleDemoLogin(demoEmail: string) {
    const demoPassword = "password123";
    setEmail(demoEmail);
    setPassword(demoPassword);
    await runLogin(demoEmail, demoPassword);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">
      <Card className="w-full max-w-md border-slate-200 bg-white shadow-sm">
        <CardHeader className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            HostDesk AI
          </span>
          <CardTitle className="text-2xl font-semibold text-slate-900">
            Sign in to your account
          </CardTitle>
          <CardDescription>
            Access your hosting support tickets, agent queue, or admin controls.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
              {fieldErrors.email && (
                <p className="text-xs text-red-600">{fieldErrors.email}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
              {fieldErrors.password && (
                <p className="text-xs text-red-600">{fieldErrors.password}</p>
              )}
            </div>

            {formError && (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {formError}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <p className="text-xs text-slate-500">
              Instant demo login (<code className="text-slate-800">password123</code>):
            </p>
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading}
                onClick={() => handleDemoLogin("customer@demo.test")}
              >
                Customer
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading}
                onClick={() => handleDemoLogin("agent@demo.test")}
              >
                Agent
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading}
                onClick={() => handleDemoLogin("admin@demo.test")}
              >
                Admin
              </Button>
            </div>
          </div>

          <p className="text-center text-sm text-slate-600">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              prefetch
              className="font-medium text-slate-900 underline"
            >
              Create account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}