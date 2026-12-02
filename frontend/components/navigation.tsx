"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { BookOpen, User, LayoutDashboard, LogOut, ChevronDown } from "lucide-react"
import { signInWithGoogle, signOutUser } from "@/lib/supabase-safe"
import { Profile } from "./profile"
import { toast } from "sonner"

interface NavigationProps {
  user: any
  onShowDashboard: () => void
  onShowGenerate: () => void
  showDashboard: boolean
}

export function Navigation({ user, onShowDashboard, onShowGenerate, showDashboard }: NavigationProps) {
  const [showProfile, setShowProfile] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleLogin = async () => {
    setIsLoading(true)
    try {
      await signInWithGoogle()
    } catch (error) {
      console.error("Login failed:", error)
      toast.error("Could not start Google sign-in")
      setIsLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await signOutUser()
    } catch (error) {
      console.error("Logout failed:", error)
      toast.error("Could not sign out")
    }
  }

  const initials =
    user?.user_metadata?.full_name
      ?.split(" ")
      .map((n: string) => n[0])
      .join("")
      .toUpperCase() || "U"

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border bg-card/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <button
            type="button"
            onClick={onShowGenerate}
            className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-80"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-secondary">
              <BookOpen className="h-4 w-4 text-foreground" strokeWidth={1.5} />
            </span>
            <span className="text-[17px] font-semibold tracking-[-0.01em] text-foreground">PaperParser</span>
          </button>

          {user && (
            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
              <button
                type="button"
                onClick={onShowGenerate}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  !showDashboard
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                Generate
              </button>
              <button
                type="button"
                onClick={onShowDashboard}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  showDashboard
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                Dashboard
              </button>
            </nav>
          )}

          <div className="flex items-center gap-3">
            {!user ? (
              <Button onClick={handleLogin} disabled={isLoading} className="h-9 gap-2.5 rounded-lg px-4 text-sm font-medium">
                {isLoading ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                ) : (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                Sign in with Google
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-10 gap-2.5 rounded-lg px-2.5 hover:bg-secondary">
                    <Avatar className="h-7 w-7 border border-border">
                      <AvatarImage
                        src={user.user_metadata?.avatar_url || "/placeholder.svg"}
                        alt={user.user_metadata?.full_name || "User"}
                      />
                      <AvatarFallback className="bg-secondary text-xs font-medium text-foreground">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="hidden flex-col items-start md:flex">
                      <span className="text-sm font-medium leading-tight text-foreground">
                        {user.user_metadata?.full_name || "Account"}
                      </span>
                    </div>
                    <ChevronDown className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="flex items-center gap-2.5 p-2">
                    <Avatar className="h-8 w-8 border border-border">
                      <AvatarImage
                        src={user.user_metadata?.avatar_url || "/placeholder.svg"}
                        alt={user.user_metadata?.full_name || "User"}
                      />
                      <AvatarFallback className="bg-secondary text-xs font-medium text-foreground">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium text-foreground">
                        {user.user_metadata?.full_name || "Account"}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setShowProfile(true)} className="cursor-pointer gap-2">
                    <User className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onShowDashboard} className="cursor-pointer gap-2">
                    <LayoutDashboard className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                    Dashboard
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="cursor-pointer gap-2 text-destructive focus:text-destructive">
                    <LogOut className="h-4 w-4" strokeWidth={1.5} />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      {showProfile && <Profile user={user} onClose={() => setShowProfile(false)} />}
    </>
  )
}
