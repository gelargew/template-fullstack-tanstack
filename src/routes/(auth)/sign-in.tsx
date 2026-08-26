import { createFileRoute } from '@tanstack/react-router'
import { fetchAuthProviders } from '@/features/auth/providers'
import { SignInForm } from '@/features/auth/sign-in-form'

export const Route = createFileRoute('/(auth)/sign-in')({
  // `?redirect` is validated by the `(auth)` layout and inherited here.
  loader: () => fetchAuthProviders(),
  component: SignInPage,
})

function SignInPage() {
  const { redirect } = Route.useSearch()
  const { google } = Route.useLoaderData()

  return <SignInForm redirectTo={redirect} googleEnabled={google} />
}
