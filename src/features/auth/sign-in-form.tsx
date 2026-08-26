import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { authClient } from '@/lib/auth/auth-client'
import { type SignInValues, signInSchema } from './schema'
import { useSessionRevalidation } from './use-session-revalidation'

export function SignInForm({
  redirectTo,
  googleEnabled,
}: {
  redirectTo?: string
  googleEnabled: boolean
}) {
  const revalidateSession = useSessionRevalidation()
  const [pending, setPending] = useState(false)

  // The resolver is wired for real here — template-nextjs has this line
  // commented out, so its forms silently never validate client-side.
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  })

  async function onSubmit(values: SignInValues) {
    setPending(true)
    const { error } = await authClient.signIn.email(values)
    if (error) {
      setPending(false)
      // Deliberately vague: don't reveal whether the address exists.
      form.setError('password', { message: error.message ?? 'Invalid email or password.' })
      return
    }
    // The `(auth)` guard performs the navigation once the session is fresh.
    await revalidateSession()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Welcome back</CardTitle>
        <CardDescription>Sign in to continue to your dashboard.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="current-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </Form>

        {googleEnabled ? (
          <>
            <div className="relative text-center text-xs text-muted-foreground">
              <span className="relative z-10 bg-card px-2">or</span>
              <span className="absolute inset-x-0 top-1/2 -z-0 border-t" />
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() =>
                authClient.signIn
                  .social({ provider: 'google', callbackURL: redirectTo ?? '/dashboard' })
                  .catch(() => toast.error('Could not start Google sign-in.'))
              }
            >
              Continue with Google
            </Button>
          </>
        ) : null}
      </CardContent>
      <CardFooter className="justify-center text-sm text-muted-foreground">
        No account?{' '}
        <Link to="/sign-up" className="ml-1 font-medium text-foreground hover:underline">
          Create one
        </Link>
      </CardFooter>
    </Card>
  )
}
