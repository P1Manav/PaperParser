"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { User, Mail, Calendar, Settings, Save, X } from "lucide-react"
import { getUserGenerations } from "@/lib/api"
import { updateUserProfile } from "@/lib/supabase-safe"
import { toast } from "sonner"

interface ProfileProps {
  user: any
  onClose: () => void
}

export function Profile({ user, onClose }: ProfileProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [displayName, setDisplayName] = useState(user?.user_metadata?.full_name || "")
  const [stats, setStats] = useState({ podcasts: 0, presentations: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadUserStats = async () => {
      if (user?.id) {
        try {
          const generations = await getUserGenerations(user.id)
          const podcasts = generations.filter((g) => g.type === "podcast").length
          const presentations = generations.filter((g) => g.type === "presentation").length
          setStats({ podcasts, presentations })
        } catch (error) {
          console.error("Error loading user stats:", error)
        }
      }
      setLoading(false)
    }

    loadUserStats()
  }, [user])

  const handleSave = async () => {
    const trimmed = displayName.trim()
    if (!trimmed) {
      toast.error("Display name cannot be empty")
      return
    }

    setIsSaving(true)
    try {
      await updateUserProfile(trimmed)
      toast.success("Profile updated")
      setIsEditing(false)
    } catch (error) {
      console.error("Error updating profile:", error)
      toast.error("Could not update profile")
    } finally {
      setIsSaving(false)
    }
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  const initials =
    user?.user_metadata?.full_name
      ?.split(" ")
      .map((n: string) => n[0])
      .join("")
      .toUpperCase() || "U"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-xs">
      <Card className="w-full max-w-md border border-border bg-card shadow-lg">
        <CardHeader className="relative pb-4 text-center">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close profile"
            className="absolute right-4 top-4 h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </Button>
          <Avatar className="mx-auto mb-3 h-16 w-16 border border-border">
            <AvatarImage
              src={user?.user_metadata?.avatar_url || "/placeholder.svg"}
              alt={user?.user_metadata?.full_name || "User"}
            />
            <AvatarFallback className="bg-secondary text-base font-medium text-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
          <CardTitle className="text-lg font-medium">{displayName || "Account"}</CardTitle>
          <CardDescription className="text-xs text-muted-foreground">{user?.email}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              <div className="flex-1">
                {isEditing ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="displayName" className="text-xs text-muted-foreground">
                      Display name
                    </Label>
                    <Input
                      id="displayName"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="h-9"
                    />
                  </div>
                ) : (
                  <div>
                    <p className="text-xs text-muted-foreground">Display name</p>
                    <p className="text-sm font-medium text-foreground">{displayName || "Not set"}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="text-sm font-medium text-foreground">{user?.email}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Member since</p>
                <p className="text-sm font-medium text-foreground">
                  {user?.created_at ? formatDate(user.created_at) : "Recently joined"}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <p className="mb-3 text-xs font-medium text-muted-foreground">Generation totals</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border bg-secondary/40 p-3 text-center">
                <p className="font-mono text-2xl font-medium tabular-nums text-foreground">
                  {loading ? "—" : stats.podcasts}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">Podcasts</p>
              </div>
              <div className="rounded-lg border border-border bg-secondary/40 p-3 text-center">
                <p className="font-mono text-2xl font-medium tabular-nums text-foreground">
                  {loading ? "—" : stats.presentations}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">Presentations</p>
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            {isEditing ? (
              <>
                <Button onClick={handleSave} disabled={isSaving} className="h-9 flex-1 gap-2">
                  <Save className="h-4 w-4" strokeWidth={1.5} />
                  {isSaving ? "Saving..." : "Save changes"}
                </Button>
                <Button variant="outline" onClick={() => setIsEditing(false)} disabled={isSaving} className="h-9">
                  Cancel
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => setIsEditing(true)} className="h-9 flex-1 gap-2">
                <Settings className="h-4 w-4" strokeWidth={1.5} />
                Edit profile
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
