"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ExternalLink, AlertTriangle, Copy, Check } from "lucide-react"
import { useState } from "react"

export function SetupRequired() {
  const [copied, setCopied] = useState<string | null>(null)

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 2000)
  }

  const envTemplate = `NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
NEXT_PUBLIC_API_URL=http://localhost:5000`

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-xl">
        <Card className="border border-border bg-card">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-[#b45309]" strokeWidth={1.5} />
              <CardTitle className="text-xl font-medium">Environment setup required</CardTitle>
            </div>
            <CardDescription className="text-sm text-muted-foreground">
              Supabase environment variables are missing in frontend/.env.local
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert>
              <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
              <AlertDescription className="text-sm">
                Required keys: <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
              </AlertDescription>
            </Alert>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-secondary font-mono text-xs font-medium text-foreground">
                  1
                </span>
                <div>
                  <p className="font-medium text-foreground">Create a Supabase project</p>
                  <p className="mt-0.5 text-muted-foreground">
                    Open{" "}
                    <a
                      href="https://supabase.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                    >
                      supabase.com
                      <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                    </a>{" "}
                    and copy your project URL and anon key from Project Settings
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-secondary font-mono text-xs font-medium text-foreground">
                  2
                </span>
                <div className="flex-1">
                  <p className="font-medium text-foreground">Add values to frontend/.env.local</p>
                  <div className="relative mt-2">
                    <pre className="overflow-x-auto rounded-lg border border-border bg-secondary/60 p-3 font-mono text-xs text-foreground">
                      <code>{envTemplate}</code>
                    </pre>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-2 top-2 h-7 w-7 p-0"
                      onClick={() => copyToClipboard(envTemplate, "env")}
                      aria-label="Copy environment template"
                    >
                      {copied === "env" ? (
                        <Check className="h-3.5 w-3.5 text-[#16a34a]" strokeWidth={1.5} />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-secondary font-mono text-xs font-medium text-foreground">
                  3
                </span>
                <div>
                  <p className="font-medium text-foreground">Restart the development server</p>
                  <p className="mt-0.5 text-muted-foreground">
                    Run <code className="font-mono text-xs">npm run dev</code> after saving the file
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
