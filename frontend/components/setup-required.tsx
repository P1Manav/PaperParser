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

  const envTemplate = `# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here

# Backend API URL
NEXT_PUBLIC_API_URL=http://localhost:5000`

  return (
    <div className="min-h-screen bg-[#f7f4ee] flex items-center justify-center p-6">
      <div className="max-w-xl w-full">
        <Card className="bg-[#fdfbf7] border-[#1f1b16]/12 rounded-2xl shadow-none">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2.5 mb-2">
              <AlertTriangle className="h-5 w-5 text-[#b45309]" strokeWidth={1.5} />
              <CardTitle className="text-xl font-medium text-[#1f1b16]">Setup required</CardTitle>
            </div>
            <CardDescription className="text-sm text-[#5e554a]">
              Supabase environment variables are missing. Add them to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert className="bg-[#efe9df]/60 border-[#1f1b16]/10 text-[#1f1b16]">
              <AlertTriangle className="h-4 w-4 text-[#b45309]" strokeWidth={1.5} />
              <AlertDescription className="text-xs leading-5">
                Required keys: <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <h3 className="text-sm font-medium text-[#1f1b16]">Setup steps</h3>

              <div className="space-y-3.5 text-sm">
                <div className="flex items-start gap-3">
                  <span className="font-mono text-xs text-[#7b7266] pt-0.5 tabular-nums">01</span>
                  <div>
                    <p className="font-medium text-[#1f1b16]">Create a Supabase project</p>
                    <p className="text-xs text-[#5e554a] mt-0.5">
                      Open{" "}
                      <a
                        href="https://supabase.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#1d4ed8] hover:underline inline-flex items-center gap-1"
                      >
                        supabase.com
                        <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                      </a>{" "}
                      and create a project.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="font-mono text-xs text-[#7b7266] pt-0.5 tabular-nums">02</span>
                  <div>
                    <p className="font-medium text-[#1f1b16]">Copy project credentials</p>
                    <p className="text-xs text-[#5e554a] mt-0.5">
                      Find your URL and anon key under Project Settings → API.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="font-mono text-xs text-[#7b7266] pt-0.5 tabular-nums">03</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#1f1b16]">Create .env.local</p>
                    <p className="text-xs text-[#5e554a] mt-0.5 mb-2">
                      Add the template below to <code className="font-mono">frontend/.env.local</code>
                    </p>
                    <div className="relative">
                      <pre className="bg-[#f7f4ee] border border-[#1f1b16]/10 p-3 rounded-lg text-xs font-mono overflow-x-auto text-[#1f1b16]">
                        <code>{envTemplate}</code>
                      </pre>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2 h-7 w-7 p-0 text-[#7b7266] hover:text-[#1f1b16]"
                        onClick={() => copyToClipboard(envTemplate, "env")}
                        aria-label="Copy environment template"
                      >
                        {copied === "env" ? (
                          <Check className="h-3.5 w-3.5 text-[#16a34a]" strokeWidth={1.5} />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="font-mono text-xs text-[#7b7266] pt-0.5 tabular-nums">04</span>
                  <div>
                    <p className="font-medium text-[#1f1b16]">Restart the dev server</p>
                    <p className="text-xs text-[#5e554a] mt-0.5">
                      Run <code className="font-mono">npm run dev</code> to load the variables.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
