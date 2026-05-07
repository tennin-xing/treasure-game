import { useState } from 'react';
import { toast } from 'sonner@2.0.3';
import { useAuth } from '../lib/auth';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Tabs, TabsList, TabsTrigger } from './ui/tabs';

type Mode = 'signin' | 'signup';

export function AuthGate() {
  const { signIn, signUp, continueAsGuest } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signIn(username, password);
        toast.success(`Welcome back, @${username}`);
      } else {
        await signUp(username, password);
        toast.success(`Account created — welcome, @${username}!`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'unknown error';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-amber-100 flex flex-col items-center justify-center p-8">
      <div className="text-center mb-6">
        <h1 className="text-4xl mb-2 text-amber-900">🏴‍☠️ Treasure Hunt Game 🏴‍☠️</h1>
        <p className="text-amber-800">Sign in to track your treasure across sessions, or play as a guest.</p>
      </div>

      <Card className="w-full max-w-md bg-white/80 backdrop-blur-sm border-amber-300">
        <CardHeader>
          <CardTitle>Welcome, treasure hunter</CardTitle>
          <CardDescription>Save your scores by creating an account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
            <TabsList className="w-full">
              <TabsTrigger value="signin" className="flex-1">Sign In</TabsTrigger>
              <TabsTrigger value="signup" className="flex-1">Sign Up</TabsTrigger>
            </TabsList>
          </Tabs>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="3-32 chars, letters/digits/underscore"
                autoComplete="username"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'at least 6 characters' : ''}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
              />
            </div>
            <Button
              type="submit"
              className="w-full bg-amber-600 hover:bg-amber-700 text-white"
              disabled={submitting}
            >
              {submitting
                ? mode === 'signin' ? 'Signing in…' : 'Creating account…'
                : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Button
        variant="outline"
        className="mt-6 border-amber-400 bg-white/80"
        onClick={continueAsGuest}
      >
        Continue as guest
      </Button>
      <p className="text-xs text-amber-700 mt-2">Guest scores are not saved.</p>
    </div>
  );
}
