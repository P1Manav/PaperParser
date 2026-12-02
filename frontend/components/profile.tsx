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
  const [formData, setFormData] = useState({
    displayName: user?.user_metadata?.full_name || "",
    email: user?.email || "",
  })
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
    const trimmed = formData.displayName.trim()
    if (!trimmed) {
      toast.error("Display name cannot be empty")
      return
    }
    try {
      setIsSaving(true)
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

  return (
    <div className="fixed inset-0 bg-[#1f1b16]/40 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md bg-[#fdfbf7] border-[#1f1b16]/12 rounded-2xl shadow-lg">
        <CardHeader className="relative text-center pb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close profile"
            className="absolute right-4 top-4 h-8 w-8 p-0 text-[#7b7266] hover:text-[#1f1b16] hover:bg-[#efe9df]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </Button>
          <Avatar className="h-16 w-16 mx-auto mb-3 border border-[#1f1b16]/10">
            <AvatarImage
              src={user?.user_metadata?.avatar_url || "/placeholder.svg"}
              alt={user?.user_metadata?.full_name || "User"}
            />
            <AvatarFallback className="text-base bg-[#efe9df] text-[#1f1b16] font-medium">
              {user?.user_metadata?.full_name
                ?.split(" ")
                .map((n: string) => n[0])
                .join("")
                .toUpperCase() || "U"}
            </AvatarFallback>
          </Avatar>
          <CardTitle className="text-lg font-medium text-[#1f1b16]">
            {formData.displayName || user?.user_metadata?.full_name || "Account"}
          </CardTitle>
          <CardDescription className="text-xs text-[#7b7266]">{user?.email}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="space-y-3.5">
            <div className="flex items-center gap-3">
              <User className="h-4 w-4 text-[#7b7266] shrink-0" strokeWidth={1.5} />
              <div className="flex-1 min-w-0">
                {isEditing ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="displayName" className="text-xs text-[#5e554a]">
                      Display name
                    </Label>
                    <Input
                      id="displayName"
                      value={formData.displayName}
                      onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                      className="h-9 bg-[#f7f4ee] border-[#1f1b16]/12"
                    />
                  </div>
                ) : (
                  <div>
                    <p className="text-xs text-[#7b7266]">Display name</p>
                    <p className="text-sm font-medium text-[#1f1b16] truncate">
                      {formData.displayName || "Not set"}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-[#7b7266] shrink-0" strokeWidth={1.5} />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-[#7b7266]">Email</p>
                <p className="text-sm font-medium text-[#1f1b16] truncate">{user?.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-[#7b7266] shrink-0" strokeWidth={1.5} />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-[#7b7266]">Member since</p>
                <p className="text-sm font-medium text-[#1f1b16]">
                  {user?.created_at ? formatDate(user.created_at) : "Recently joined"}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-[#1f1b16]/10 pt-4">
            <p className="text-xs text-[#7b7266] mb-3">Generated items</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#f7f4ee] border border-[#1f1b16]/8 rounded-lg p-3">
                <p className="text-2xl font-medium text-[#1f1b16] tabular-nums">
                  {loading ? "—" : stats.podcasts}
                </p>
                <p className="text-xs text-[#7b7266]">Podcasts</p>
              </div>
              <div className="bg-[#f7f4ee] border border-[#1f1b16]/8 rounded-lg p-3">
                <p className="text-2xl font-medium text-[#1f1b16] tabular-nums">
                  {loading ? "—" : stats.presentations}
                </p>
                <p className="text-xs text-[#7b7266]">Presentations</p>
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            {isEditing ? (
              <>
                <Button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex-1 h-9 bg-[#1f1b16] hover:bg-[#332d25] text-[#fdfbf7]"
                >
                  <Save className="h-4 w-4 mr-2" strokeWidth={1.5} />
                  {isSaving ? "Saving..." : "Save changes"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setIsEditing(false)}
                  className="h-9 border-[#1f1b16]/15 text-[#1f1b16]"
                >
                  Cancel
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                onClick={() => setIsEditing(true)}
                className="flex-1 h-9 border-[#1f1b16]/15 text-[#1f1b16] hover:bg-[#efe9df]"
              >
                <Settings className="h-4 w-4 mr-2" strokeWidth={1.5} />
                Edit profile
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
