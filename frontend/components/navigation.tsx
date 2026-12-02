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
import { User, LayoutDashboard, LogOut, ChevronDown } from "lucide-react"
import { signInWithGoogle, signOutUser } from "@/lib/supabase-safe"
import { toast } from "sonner"
import { Profile } from "./profile"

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
      toast.error("Could not start Google sign-in. Please try again.")
      setIsLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await signOutUser()
    } catch (error) {
      console.error("Logout failed:", error)
      toast.error("Could not sign out. Please try again.")
    }
  }

  return (
    <>
      <header className="bg-[#fdfbf7]/95 backdrop-blur-sm border-b border-[#1f1b16]/10 sticky top-0 z-50">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="flex justify-between items-center h-16">
            {/* Brand */}
            <button
              type="button"
              onClick={onShowGenerate}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] rounded-md px-1 py-1"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect x="3" y="2.5" width="14" height="15" rx="2" stroke="#1f1b16" strokeWidth="1.5" />
                <line x1="6.5" y1="7" x2="13.5" y2="7" stroke="#1d4ed8" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="6.5" y1="10.5" x2="13.5" y2="10.5" stroke="#1f1b16" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="6.5" y1="14" x2="10.5" y2="14" stroke="#7b7266" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <span className="text-[17px] font-semibold tracking-[-0.01em] text-[#1f1b16]">PaperParser</span>
            </button>

            {/* Navigation Links */}
            {user && (
              <nav className="hidden md:flex items-center gap-1 bg-[#efe9df]/70 p-1 rounded-lg border border-[#1f1b16]/8">
                <button
                  type="button"
                  onClick={onShowGenerate}
                  className={`h-8 px-4 rounded-md text-sm font-medium transition-colors duration-150 ${
                    !showDashboard
                      ? "bg-[#fdfbf7] text-[#1f1b16] shadow-sm border border-[#1f1b16]/10"
                      : "text-[#5e554a] hover:text-[#1f1b16]"
                  }`}
                >
                  Generate
                </button>
                <button
                  type="button"
                  onClick={onShowDashboard}
                  className={`h-8 px-4 rounded-md text-sm font-medium transition-colors duration-150 ${
                    showDashboard
                      ? "bg-[#fdfbf7] text-[#1f1b16] shadow-sm border border-[#1f1b16]/10"
                      : "text-[#5e554a] hover:text-[#1f1b16]"
                  }`}
                >
                  Dashboard
                </button>
              </nav>
            )}

            {/* Authentication */}
            <div className="flex items-center gap-3">
              {!user ? (
                <Button
                  onClick={handleLogin}
                  disabled={isLoading}
                  className="h-9 px-4 bg-[#1f1b16] hover:bg-[#332d25] text-[#fdfbf7] rounded-lg text-sm font-medium transition-colors duration-150 flex items-center gap-2.5"
                >
                  {isLoading ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-[#fdfbf7]/30 border-t-[#fdfbf7]" />
                  ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                    <Button
                      variant="ghost"
                      className="flex items-center gap-2.5 h-10 px-2 hover:bg-[#efe9df] rounded-lg transition-colors duration-150"
                    >
                      <Avatar className="h-7 w-7 border border-[#1f1b16]/10">
                        <AvatarImage
                          src={user.user_metadata?.avatar_url || "/placeholder.svg"}
                          alt={user.user_metadata?.full_name || "User"}
                        />
                        <AvatarFallback className="bg-[#efe9df] text-[#1f1b16] text-xs font-medium">
                          {user.user_metadata?.full_name
                            ?.split(" ")
                            .map((n: string) => n[0])
                            .join("")
                            .toUpperCase() || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="hidden md:flex flex-col items-start text-left">
                        <span className="text-sm font-medium text-[#1f1b16] leading-tight">
                          {user.user_metadata?.full_name || "Account"}
                        </span>
                        <span className="text-xs text-[#7b7266] leading-tight">{user.email}</span>
                      </div>
                      <ChevronDown className="h-4 w-4 text-[#7b7266]" strokeWidth={1.5} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 bg-[#fdfbf7] border-[#1f1b16]/10">
                    <div className="flex items-center gap-2.5 p-2">
                      <Avatar className="h-8 w-8 border border-[#1f1b16]/10">
                        <AvatarImage
                          src={user.user_metadata?.avatar_url || "/placeholder.svg"}
                          alt={user.user_metadata?.full_name || "User"}
                        />
                        <AvatarFallback className="bg-[#efe9df] text-[#1f1b16] text-xs font-medium">
                          {user.user_metadata?.full_name
                            ?.split(" ")
                            .map((n: string) => n[0])
                            .join("")
                            .toUpperCase() || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium text-[#1f1b16] truncate">
                          {user.user_metadata?.full_name || "Account"}
                        </span>
                        <span className="text-xs text-[#7b7266] truncate">{user.email}</span>
                      </div>
                    </div>
                    <DropdownMenuSeparator className="bg-[#1f1b16]/10" />
                    <DropdownMenuItem onClick={() => setShowProfile(true)} className="cursor-pointer text-[#1f1b16]">
                      <User className="h-4 w-4 mr-2 text-[#7b7266]" strokeWidth={1.5} />
                      Profile
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onShowGenerate} className="cursor-pointer md:hidden text-[#1f1b16]">
                      <LayoutDashboard className="h-4 w-4 mr-2 text-[#7b7266]" strokeWidth={1.5} />
                      Generate
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onShowDashboard} className="cursor-pointer text-[#1f1b16]">
                      <LayoutDashboard className="h-4 w-4 mr-2 text-[#7b7266]" strokeWidth={1.5} />
                      Dashboard
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="bg-[#1f1b16]/10" />
                    <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-[#dc2626]">
                      <LogOut className="h-4 w-4 mr-2" strokeWidth={1.5} />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </div>
      </header>

      {showProfile && <Profile user={user} onClose={() => setShowProfile(false)} />}
    </>
  )
}
