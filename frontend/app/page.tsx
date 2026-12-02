"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Upload, Mic, FileText, Download, Presentation, Headphones, ArrowRight, Check } from "lucide-react"
import { DashboardSection } from "@/components/dashboard"
import { Navigation } from "@/components/navigation"
import { FileUpload } from "@/components/file-upload"
import { onAuthStateChanged, isSupabaseConfigured, signInWithGoogle } from "@/lib/supabase-safe"
import { generateContent as apiGenerateContent, pollGenerationStatus, type GenerationStatus } from "@/lib/api"
import { SetupRequired } from "@/components/setup-required"
import { toast } from "sonner"

interface GenerationItem {
  id: string
  type: "podcast" | "presentation"
  title: string
  duration?: string
  slides?: number
  downloadUrl: string
  download_url?: string
  status: "processing" | "completed" | "failed"
  error?: string
  AlexVoice?: string
  AveryVoice?: string
  quality?: string
  template?: string
  length?: string
}

export default function PaperParserLanding() {
  const [isGenerating, setIsGenerating] = useState(false)
  const [results, setResults] = useState<GenerationItem[]>([])
  const [activeTab, setActiveTab] = useState("podcast")
  const [user, setUser] = useState<any>(null)
  const [showDashboard, setShowDashboard] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [uploadProgress, setUploadProgress] = useState(0)

  const [podcastSettings, setPodcastSettings] = useState({
    AlexVoice: "",
    AveryVoice: "",
    quality: "",
  })

  const [presentationSettings, setPresentationSettings] = useState({
    template: "",
    length: "",
  })

  useEffect(() => {
    const {
      data: { subscription },
    } = onAuthStateChanged((currentUser) => {
      setUser(currentUser)
      setAuthLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const handleFileSelect = (file: File) => {
    setSelectedFile(file)
  }

  const handleFileRemove = () => {
    setSelectedFile(null)
  }

  const handleHeroAction = async () => {
    if (user) {
      document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" })
      return
    }
    try {
      await signInWithGoogle()
    } catch (error) {
      console.error("Login failed:", error)
      toast.error("Could not start Google sign-in")
    }
  }

  const handleGenerate = async (type: "podcast" | "presentation") => {
    if (!selectedFile || !user) {
      toast.error("Upload a PDF file and sign in first")
      return
    }

    if (type === "podcast") {
      if (!podcastSettings.AlexVoice || !podcastSettings.AveryVoice || !podcastSettings.quality) {
        toast.error("Select both host voices and an audio quality")
        return
      }
    } else {
      if (!presentationSettings.template || !presentationSettings.length) {
        toast.error("Select a template and presentation length")
        return
      }
    }

    const settings = type === "podcast" ? podcastSettings : presentationSettings
    setIsGenerating(true)
    setIsUploading(true)

    let createdId: string | null = null

    try {
      const response = await apiGenerateContent({
        file: selectedFile,
        outputType: type,
        settings,
        userId: user.id,
      })

      createdId = response.generationId

      const placeholder: GenerationItem = {
        id: createdId,
        type,
        title: selectedFile.name.replace(/\.pdf$/i, ""),
        downloadUrl: "",
        status: "processing",
        ...settings,
      }
      setResults((prev) => [placeholder, ...prev])
      setIsUploading(false)

      const finalStatus = await pollGenerationStatus(createdId, (statusUpdate: GenerationStatus) => {
        setResults((prev) =>
          prev.map((item) =>
            item.id === statusUpdate.id
              ? {
                  ...item,
                  status: statusUpdate.status,
                  download_url: statusUpdate.download_url,
                  downloadUrl: statusUpdate.download_url || item.downloadUrl,
                  duration: statusUpdate.duration,
                  slides: statusUpdate.slides,
                  error: statusUpdate.error,
                }
              : item,
          ),
        )
      })

      if (finalStatus.status === "completed") {
        toast.success(`${type === "podcast" ? "Podcast" : "Presentation"} is ready`)
      } else {
        toast.error(finalStatus.error || `Failed to generate ${type}`)
      }

      setSelectedFile(null)
      if (type === "podcast") {
        setPodcastSettings({ AlexVoice: "", AveryVoice: "", quality: "" })
      } else {
        setPresentationSettings({ template: "", length: "" })
      }
    } catch (error) {
      console.error("Generation failed:", error)
      toast.error(error instanceof Error ? error.message : "Failed to start generation")
      if (createdId) {
        setResults((prev) => prev.filter((item) => item.id !== createdId))
      }
    } finally {
      setIsGenerating(false)
      setIsUploading(false)
      setUploadProgress(0)
    }
  }

  const getDownloadExtension = (result: GenerationItem) => {
    if (result.type === "presentation") return "pptx"
    const url = result.downloadUrl || result.download_url || ""
    if (url.toLowerCase().endsWith(".wav") || result.quality === "high") return "wav"
    return "mp3"
  }

  const handleDownload = (result: GenerationItem) => {
    const downloadUrl = result.downloadUrl || result.download_url
    if (!downloadUrl) {
      toast.error("Download not available")
      return
    }

    const ext = getDownloadExtension(result)
    const link = document.createElement("a")
    link.href = downloadUrl
    link.download = `${result.title}.${ext}`
    link.target = "_blank"
    link.rel = "noopener noreferrer"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  if (!isSupabaseConfigured()) {
    return <SetupRequired />
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#f7f4ee] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-[#1f1b16]/20 border-t-[#1f1b16] mx-auto" />
          <p className="mt-3 text-sm text-[#5e554a]">Loading</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f7f4ee] text-[#1f1b16] flex flex-col">
      <Navigation
        user={user}
        onShowDashboard={() => setShowDashboard(true)}
        onShowGenerate={() => setShowDashboard(false)}
        showDashboard={showDashboard}
      />

      <main className="flex-1">
        {!showDashboard ? (
          <>
            {/* Hero */}
            <section className="border-b border-[#1f1b16]/10">
              <div className="max-w-[1200px] mx-auto px-6 py-16 md:py-24">
                <div className="grid lg:grid-cols-12 gap-12 items-center">
                  {/* Left: Copy & Primary Action */}
                  <div className="lg:col-span-6 space-y-6">
                    <p className="font-mono text-xs text-[#7b7266] tracking-[0.02em]">
                      Academic PDF to audio & slides
                    </p>
                    <h1 className="text-[36px] md:text-[52px] leading-[1.06] tracking-[-0.025em] font-medium text-[#1f1b16]">
                      Turn research papers into podcasts and slide decks
                    </h1>
                    <p className="text-base md:text-lg leading-7 text-[#5e554a] max-w-[34rem]">
                      Upload a scholarly PDF to generate a two-host audio discussion or a structured PowerPoint deck
                      with extracted figures.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <Button
                        onClick={handleHeroAction}
                        className="h-11 px-5 bg-[#1d4ed8] hover:bg-[#1e40af] text-[#fdfbf7] rounded-lg text-sm font-medium transition-colors duration-150"
                      >
                        {user ? "Upload a paper" : "Sign in with Google"}
                        <ArrowRight className="h-4 w-4 ml-2" strokeWidth={1.5} />
                      </Button>
                      <a
                        href="#formats"
                        className="h-11 px-4 inline-flex items-center text-sm font-medium text-[#5e554a] hover:text-[#1f1b16] transition-colors duration-150"
                      >
                        Output formats
                      </a>
                    </div>
                  </div>

                  {/* Right: Product Preview Moment */}
                  <div className="lg:col-span-6">
                    <div className="bg-[#fdfbf7] border border-[#1f1b16]/12 rounded-2xl p-5 space-y-4">
                      {/* Source Paper Header */}
                      <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1f1b16]/10">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-9 w-9 rounded-lg bg-[#efe9df] border border-[#1f1b16]/8 flex items-center justify-center shrink-0">
                            <FileText className="h-4 w-4 text-[#1f1b16]" strokeWidth={1.5} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#1f1b16] truncate">
                              Attention Is All You Need.pdf
                            </p>
                            <p className="text-xs font-mono text-[#7b7266] tabular-nums">
                              Vaswani et al. · 15 pages
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono text-[#16a34a] shrink-0">Parsed</span>
                      </div>

                      {/* Output Preview: Podcast + Slides */}
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div className="bg-[#f7f4ee] border border-[#1f1b16]/8 rounded-xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-mono text-[#1d4ed8]">01 / Podcast</span>
                            <span className="text-xs font-mono text-[#7b7266] tabular-nums">12:40</span>
                          </div>
                          <div className="space-y-2 text-xs leading-5 text-[#5e554a]">
                            <p>
                              <span className="font-medium text-[#1f1b16]">Alex:</span> Instead of processing tokens
                              sequentially, the transformer attends to every position at once.
                            </p>
                            <p>
                              <span className="font-medium text-[#1f1b16]">Avery:</span> Which cuts training time while
                              capturing long-range dependencies.
                            </p>
                          </div>
                        </div>

                        <div className="bg-[#f7f4ee] border border-[#1f1b16]/8 rounded-xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-mono text-[#7b7266]">02 / Slides</span>
                            <span className="text-xs font-mono text-[#7b7266] tabular-nums">15 slides</span>
                          </div>
                          <ul className="space-y-2 text-xs text-[#5e554a] font-mono tabular-nums">
                            <li className="flex items-center justify-between border-b border-[#1f1b16]/8 pb-1.5">
                              <span className="text-[#1f1b16] font-sans">Architecture overview</span>
                              <span>01</span>
                            </li>
                            <li className="flex items-center justify-between border-b border-[#1f1b16]/8 pb-1.5">
                              <span className="text-[#1f1b16] font-sans">Scaled dot-product</span>
                              <span>04</span>
                            </li>
                            <li className="flex items-center justify-between">
                              <span className="text-[#1f1b16] font-sans">WMT14 BLEU results</span>
                              <span>11</span>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Sign-in Prompt for Guests */}
            {!user && (
              <section className="bg-[#efe9df]/50 border-b border-[#1f1b16]/10">
                <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h2 className="text-base font-medium text-[#1f1b16]">Sign in to save your generations</h2>
                    <p className="text-sm text-[#5e554a]">
                      Connect with Google to upload papers and access your dashboard history.
                    </p>
                  </div>
                  <Button
                    onClick={handleHeroAction}
                    variant="outline"
                    className="h-9 px-4 border-[#1f1b16]/15 bg-[#fdfbf7] text-[#1f1b16] hover:bg-[#efe9df] shrink-0"
                  >
                    Sign in with Google
                  </Button>
                </div>
              </section>
            )}

            {/* Formats Overview */}
            <section id="formats" className="py-16 border-b border-[#1f1b16]/10">
              <div className="max-w-[1200px] mx-auto px-6">
                <div className="mb-10">
                  <p className="font-mono text-xs text-[#7b7266] mb-2">Formats</p>
                  <h2 className="text-2xl md:text-3xl font-medium tracking-[-0.015em] text-[#1f1b16]">
                    Two ways to review a paper
                  </h2>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
                    <CardHeader className="p-6 pb-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="p-2 bg-[#efe9df] rounded-lg border border-[#1f1b16]/8">
                          <Headphones className="h-4 w-4 text-[#1f1b16]" strokeWidth={1.5} />
                        </div>
                        <span className="font-mono text-xs text-[#7b7266] tabular-nums">01</span>
                      </div>
                      <CardTitle className="text-lg font-medium text-[#1f1b16]">Podcast generation</CardTitle>
                      <CardDescription className="text-sm text-[#5e554a]">
                        Convert dense sections into a natural dialogue between two hosts
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-6 pb-6">
                      <ul className="space-y-2.5 text-sm text-[#5e554a]">
                        <li className="flex items-center gap-2.5">
                          <Check className="h-4 w-4 text-[#1d4ed8] shrink-0" strokeWidth={1.5} />
                          30 distinct voices for Alex and Avery
                        </li>
                        <li className="flex items-center gap-2.5">
                          <Check className="h-4 w-4 text-[#1d4ed8] shrink-0" strokeWidth={1.5} />
                          Studio WAV (Gemini TTS) or fast MP3 (Edge TTS)
                        </li>
                        <li className="flex items-center gap-2.5">
                          <Check className="h-4 w-4 text-[#1d4ed8] shrink-0" strokeWidth={1.5} />
                          Chunked summarization preserves methodology and results
                        </li>
                      </ul>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
                    <CardHeader className="p-6 pb-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="p-2 bg-[#efe9df] rounded-lg border border-[#1f1b16]/8">
                          <Presentation className="h-4 w-4 text-[#1f1b16]" strokeWidth={1.5} />
                        </div>
                        <span className="font-mono text-xs text-[#7b7266] tabular-nums">02</span>
                      </div>
                      <CardTitle className="text-lg font-medium text-[#1f1b16]">Presentation creation</CardTitle>
                      <CardDescription className="text-sm text-[#5e554a]">
                        Build an editable PowerPoint deck aligned to academic structure
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-6 pb-6">
                      <ul className="space-y-2.5 text-sm text-[#5e554a]">
                        <li className="flex items-center gap-2.5">
                          <Check className="h-4 w-4 text-[#1d4ed8] shrink-0" strokeWidth={1.5} />
                          20 built-in slide templates
                        </li>
                        <li className="flex items-center gap-2.5">
                          <Check className="h-4 w-4 text-[#1d4ed8] shrink-0" strokeWidth={1.5} />
                          Short, medium, and long deck lengths
                        </li>
                        <li className="flex items-center gap-2.5">
                          <Check className="h-4 w-4 text-[#1d4ed8] shrink-0" strokeWidth={1.5} />
                          Automatic figure extraction and caption matching
                        </li>
                      </ul>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </section>

            {/* Workspace (Logged-in Users) */}
            {user && (
              <section id="workspace" className="py-16">
                <div className="max-w-[880px] mx-auto px-6 space-y-6">
                  <div>
                    <p className="font-mono text-xs text-[#7b7266] mb-2">Workspace</p>
                    <h2 className="text-2xl font-medium tracking-[-0.015em] text-[#1f1b16]">Convert a paper</h2>
                  </div>

                  <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
                    <CardHeader className="px-6 pt-6 pb-3">
                      <CardTitle className="text-sm font-medium text-[#1f1b16] flex items-center gap-2">
                        <Upload className="h-4 w-4 text-[#7b7266]" strokeWidth={1.5} />
                        Source PDF
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-6 pb-6">
                      <FileUpload
                        onFileSelect={handleFileSelect}
                        selectedFile={selectedFile}
                        onFileRemove={handleFileRemove}
                        isUploading={isUploading}
                        uploadProgress={uploadProgress}
                      />
                    </CardContent>
                  </Card>

                  <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 bg-[#efe9df] p-1 rounded-lg border border-[#1f1b16]/8 h-10">
                      <TabsTrigger
                        value="podcast"
                        className="flex items-center gap-2 rounded-md text-sm data-[state=active]:bg-[#fdfbf7] data-[state=active]:text-[#1f1b16] data-[state=active]:shadow-sm"
                      >
                        <Headphones className="h-4 w-4" strokeWidth={1.5} />
                        Podcast
                      </TabsTrigger>
                      <TabsTrigger
                        value="presentation"
                        className="flex items-center gap-2 rounded-md text-sm data-[state=active]:bg-[#fdfbf7] data-[state=active]:text-[#1f1b16] data-[state=active]:shadow-sm"
                      >
                        <Presentation className="h-4 w-4" strokeWidth={1.5} />
                        Presentation
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="podcast" className="mt-4">
                      <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
                        <CardHeader className="px-6 pt-6 pb-4">
                          <CardTitle className="text-base font-medium text-[#1f1b16]">Podcast settings</CardTitle>
                          <CardDescription className="text-xs text-[#7b7266]">
                            Select voices for both hosts and choose the audio format
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="px-6 pb-6 space-y-6">
                          <div className="grid md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                              <Label htmlFor="alex-voice" className="text-xs text-[#5e554a]">
                                Alex voice
                              </Label>
                              <Select
                                value={podcastSettings.AlexVoice}
                                onValueChange={(value) => setPodcastSettings({ ...podcastSettings, AlexVoice: value })}
                              >
                                <SelectTrigger id="alex-voice" className="h-10 bg-[#f7f4ee] border-[#1f1b16]/12">
                                  <SelectValue placeholder="Select voice" />
                                </SelectTrigger>
                                <SelectContent className="bg-[#fdfbf7] border-[#1f1b16]/12">
                                  <SelectItem value="Zephyr">Zephyr (Bright)</SelectItem>
                                  <SelectItem value="Puck">Puck (Upbeat)</SelectItem>
                                  <SelectItem value="Charon">Charon (Informative)</SelectItem>
                                  <SelectItem value="Kore">Kore (Firm)</SelectItem>
                                  <SelectItem value="Fenrir">Fenrir (Excitable)</SelectItem>
                                  <SelectItem value="Leda">Leda (Youthful)</SelectItem>
                                  <SelectItem value="Orus">Orus (Firm)</SelectItem>
                                  <SelectItem value="Aoede">Aoede (Breezy)</SelectItem>
                                  <SelectItem value="Callirrhoe">Callirrhoe (Easy-going)</SelectItem>
                                  <SelectItem value="Autonoe">Autonoe (Bright)</SelectItem>
                                  <SelectItem value="Enceladus">Enceladus (Breathy)</SelectItem>
                                  <SelectItem value="Iapetus">Iapetus (Clear)</SelectItem>
                                  <SelectItem value="Umbriel">Umbriel (Easy-going)</SelectItem>
                                  <SelectItem value="Algieba">Algieba (Smooth)</SelectItem>
                                  <SelectItem value="Despina">Despina (Smooth)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-2">
                              <Label htmlFor="avery-voice" className="text-xs text-[#5e554a]">
                                Avery voice
                              </Label>
                              <Select
                                value={podcastSettings.AveryVoice}
                                onValueChange={(value) => setPodcastSettings({ ...podcastSettings, AveryVoice: value })}
                              >
                                <SelectTrigger id="avery-voice" className="h-10 bg-[#f7f4ee] border-[#1f1b16]/12">
                                  <SelectValue placeholder="Select voice" />
                                </SelectTrigger>
                                <SelectContent className="bg-[#fdfbf7] border-[#1f1b16]/12">
                                  <SelectItem value="Erinome">Erinome (Clear)</SelectItem>
                                  <SelectItem value="Algenib">Algenib (Gravelly)</SelectItem>
                                  <SelectItem value="Rasalgethi">Rasalgethi (Informative)</SelectItem>
                                  <SelectItem value="Laomedeia">Laomedeia (Upbeat)</SelectItem>
                                  <SelectItem value="Achernar">Achernar (Soft)</SelectItem>
                                  <SelectItem value="Alnilam">Alnilam (Firm)</SelectItem>
                                  <SelectItem value="Schedar">Schedar (Even)</SelectItem>
                                  <SelectItem value="Gacrux">Gacrux (Mature)</SelectItem>
                                  <SelectItem value="Pulcherrima">Pulcherrima (Forward)</SelectItem>
                                  <SelectItem value="Achird">Achird (Friendly)</SelectItem>
                                  <SelectItem value="Zubenelgenubi">Zubenelgenubi (Casual)</SelectItem>
                                  <SelectItem value="Vindemiatrix">Vindemiatrix (Gentle)</SelectItem>
                                  <SelectItem value="Sadachbia">Sadachbia (Lively)</SelectItem>
                                  <SelectItem value="Sadaltager">Sadaltager (Knowledgeable)</SelectItem>
                                  <SelectItem value="Sulafat">Sulafat (Warm)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-2">
                              <Label htmlFor="quality-select" className="text-xs text-[#5e554a]">
                                Audio quality
                              </Label>
                              <Select
                                value={podcastSettings.quality}
                                onValueChange={(value) => setPodcastSettings({ ...podcastSettings, quality: value })}
                              >
                                <SelectTrigger id="quality-select" className="h-10 bg-[#f7f4ee] border-[#1f1b16]/12">
                                  <SelectValue placeholder="Select quality" />
                                </SelectTrigger>
                                <SelectContent className="bg-[#fdfbf7] border-[#1f1b16]/12">
                                  <SelectItem value="high">High (Gemini TTS · WAV)</SelectItem>
                                  <SelectItem value="low">Standard (Edge TTS · MP3)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          <Button
                            onClick={() => handleGenerate("podcast")}
                            disabled={isGenerating || !selectedFile}
                            className="w-full h-10 bg-[#1d4ed8] hover:bg-[#1e40af] text-[#fdfbf7] rounded-lg font-medium transition-colors duration-150"
                          >
                            {isGenerating ? (
                              <>
                                <div className="animate-spin rounded-full h-4 w-4 border-2 border-[#fdfbf7]/30 border-t-[#fdfbf7] mr-2" />
                                {isUploading ? "Uploading..." : "Generating podcast..."}
                              </>
                            ) : (
                              <>
                                <Mic className="h-4 w-4 mr-2" strokeWidth={1.5} />
                                Generate podcast
                              </>
                            )}
                          </Button>
                        </CardContent>
                      </Card>
                    </TabsContent>

                    <TabsContent value="presentation" className="mt-4">
                      <Card className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
                        <CardHeader className="px-6 pt-6 pb-4">
                          <CardTitle className="text-base font-medium text-[#1f1b16]">Presentation settings</CardTitle>
                          <CardDescription className="text-xs text-[#7b7266]">
                            Choose a slide template and target deck length
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="px-6 pb-6 space-y-6">
                          <div className="grid md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label htmlFor="template-number" className="text-xs text-[#5e554a]">
                                Template
                              </Label>
                              <Select
                                value={presentationSettings.template}
                                onValueChange={(value) =>
                                  setPresentationSettings({ ...presentationSettings, template: value })
                                }
                              >
                                <SelectTrigger id="template-number" className="h-10 bg-[#f7f4ee] border-[#1f1b16]/12">
                                  <SelectValue placeholder="Choose template (1–20)" />
                                </SelectTrigger>
                                <SelectContent className="bg-[#fdfbf7] border-[#1f1b16]/12">
                                  {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => (
                                    <SelectItem key={num} value={num.toString()}>
                                      Template {num}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-2">
                              <Label htmlFor="presentation-length" className="text-xs text-[#5e554a]">
                                Deck length
                              </Label>
                              <Select
                                value={presentationSettings.length}
                                onValueChange={(value) =>
                                  setPresentationSettings({ ...presentationSettings, length: value })
                                }
                              >
                                <SelectTrigger
                                  id="presentation-length"
                                  className="h-10 bg-[#f7f4ee] border-[#1f1b16]/12"
                                >
                                  <SelectValue placeholder="Select length" />
                                </SelectTrigger>
                                <SelectContent className="bg-[#fdfbf7] border-[#1f1b16]/12">
                                  <SelectItem value="short">Short (5–8 slides)</SelectItem>
                                  <SelectItem value="medium">Medium (10–15 slides)</SelectItem>
                                  <SelectItem value="long">Long (20–30 slides)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          <Button
                            onClick={() => handleGenerate("presentation")}
                            disabled={isGenerating || !selectedFile}
                            className="w-full h-10 bg-[#1d4ed8] hover:bg-[#1e40af] text-[#fdfbf7] rounded-lg font-medium transition-colors duration-150"
                          >
                            {isGenerating ? (
                              <>
                                <div className="animate-spin rounded-full h-4 w-4 border-2 border-[#fdfbf7]/30 border-t-[#fdfbf7] mr-2" />
                                {isUploading ? "Uploading..." : "Generating presentation..."}
                              </>
                            ) : (
                              <>
                                <FileText className="h-4 w-4 mr-2" strokeWidth={1.5} />
                                Generate presentation
                              </>
                            )}
                          </Button>
                        </CardContent>
                      </Card>
                    </TabsContent>
                  </Tabs>
                </div>
              </section>
            )}

            {/* Session Results */}
            {results.length > 0 && user && (
              <section className="pb-16">
                <div className="max-w-[880px] mx-auto px-6 space-y-4">
                  <h3 className="text-base font-medium text-[#1f1b16]">Recent outputs</h3>

                  <div className="space-y-3">
                    {results.map((result) => {
                      const ext = getDownloadExtension(result).toUpperCase()
                      return (
                        <Card key={result.id} className="bg-[#fdfbf7] border-[#1f1b16]/10 rounded-xl shadow-none">
                          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="p-2.5 rounded-lg bg-[#efe9df] border border-[#1f1b16]/8 shrink-0">
                                {result.type === "podcast" ? (
                                  <Headphones className="h-4 w-4 text-[#1f1b16]" strokeWidth={1.5} />
                                ) : (
                                  <Presentation className="h-4 w-4 text-[#1f1b16]" strokeWidth={1.5} />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-sm text-[#1f1b16] truncate">{result.title}</p>
                                <p className="text-xs font-mono text-[#7b7266] tabular-nums mt-0.5">
                                  {result.type === "podcast"
                                    ? `${result.AlexVoice || "Alex"} & ${result.AveryVoice || "Avery"} · ${ext}`
                                    : `${result.slides || "—"} slides · Template ${result.template || "1"}`}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              {result.status === "processing" && (
                                <span className="inline-flex items-center gap-2 text-xs font-mono text-[#b45309]">
                                  <span className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-[#b45309]/30 border-t-[#b45309]" />
                                  Processing
                                </span>
                              )}

                              {result.status === "completed" && (
                                <Button
                                  size="sm"
                                  onClick={() => handleDownload(result)}
                                  disabled={!result.downloadUrl && !result.download_url}
                                  className="h-9 px-3.5 bg-[#1f1b16] hover:bg-[#332d25] text-[#fdfbf7]"
                                >
                                  <Download className="h-4 w-4 mr-1.5" strokeWidth={1.5} />
                                  Download {ext}
                                </Button>
                              )}

                              {result.status === "failed" && (
                                <span className="text-xs font-mono text-[#dc2626]">
                                  {result.error || "Generation failed"}
                                </span>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                </div>
              </section>
            )}
          </>
        ) : (
          <DashboardSection user={user} />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1f1b16]/10 bg-[#efe9df]/40">
        <div className="max-w-[1200px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="3" y="2.5" width="14" height="15" rx="2" stroke="#1f1b16" strokeWidth="1.5" />
              <line x1="6.5" y1="7" x2="13.5" y2="7" stroke="#1d4ed8" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="6.5" y1="10.5" x2="13.5" y2="10.5" stroke="#1f1b16" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="6.5" y1="14" x2="10.5" y2="14" stroke="#7b7266" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span className="text-sm font-medium text-[#1f1b16]">PaperParser</span>
            <span className="text-xs text-[#7b7266]">· © 2026</span>
          </div>

          <div className="flex items-center gap-6 text-xs text-[#5e554a]">
            <a
              href="https://github.com/P1Manav"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#1f1b16] transition-colors duration-150"
            >
              GitHub
            </a>
            <a
              href="https://www.linkedin.com/in/manavdprajapati/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#1f1b16] transition-colors duration-150"
            >
              LinkedIn
            </a>
            <a
              href="mailto:maxprajapati606@gmail.com"
              className="hover:text-[#1f1b16] transition-colors duration-150"
            >
              Email
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
