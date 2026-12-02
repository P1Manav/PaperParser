"use client"

import type React from "react"
import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Upload, FileText, X, CheckCircle2, AlertCircle } from "lucide-react"

interface FileUploadProps {
  onFileSelect: (file: File) => void
  selectedFile: File | null
  onFileRemove: () => void
  isUploading?: boolean
  uploadProgress?: number
}

export function FileUpload({
  onFileSelect,
  selectedFile,
  onFileRemove,
  isUploading = false,
  uploadProgress = 0,
}: FileUploadProps) {
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const validateFile = (file: File): string | null => {
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
    if (!isPdf) {
      return "Upload a PDF file"
    }

    const maxSize = 50 * 1024 * 1024
    if (file.size > maxSize) {
      return "File size must be under 50 MB"
    }

    return null
  }

  const handleFileSelect = (file: File) => {
    const validationError = validateFile(file)
    if (validationError) {
      setError(validationError)
      return
    }

    setError(null)
    onFileSelect(file)
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0])
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0])
    }
  }

  const handleClick = () => {
    fileInputRef.current?.click()
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 B"
    const k = 1024
    const sizes = ["B", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${Number.parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
  }

  if (selectedFile) {
    return (
      <div className="border border-[#1f1b16]/12 bg-[#efe9df]/50 rounded-xl p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-[#fdfbf7] border border-[#1f1b16]/10 rounded-lg shrink-0">
              <FileText className="h-4 w-4 text-[#1d4ed8]" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <p className="font-medium text-sm text-[#1f1b16] truncate">{selectedFile.name}</p>
              <p className="text-xs font-mono text-[#7b7266] tabular-nums">{formatFileSize(selectedFile.size)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <CheckCircle2 className="h-4 w-4 text-[#16a34a]" strokeWidth={1.5} />
            {!isUploading && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onFileRemove}
                aria-label="Remove file"
                className="h-8 w-8 p-0 text-[#7b7266] hover:text-[#dc2626] hover:bg-[#fdfbf7]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            )}
          </div>
        </div>

        {isUploading && (
          <div className="space-y-2 mt-4">
            <div className="flex justify-between text-xs text-[#5e554a] font-mono tabular-nums">
              <span>Uploading</span>
              <span>{uploadProgress}%</span>
            </div>
            <Progress value={uploadProgress} className="h-1.5" />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            handleClick()
          }
        }}
        className={`border border-dashed rounded-xl p-8 text-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
          dragActive
            ? "border-[#1d4ed8] bg-[#1d4ed8]/5"
            : error
              ? "border-[#dc2626]/50 bg-[#dc2626]/5"
              : "border-[#1f1b16]/20 hover:border-[#1f1b16]/40 bg-[#f7f4ee]/60"
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <Upload
          className={`h-5 w-5 mx-auto mb-3 ${error ? "text-[#dc2626]" : "text-[#7b7266]"}`}
          strokeWidth={1.5}
        />
        <p className={`text-sm font-medium mb-1 ${error ? "text-[#dc2626]" : "text-[#1f1b16]"}`}>
          {dragActive ? "Drop PDF here" : "Drop a PDF here or click to browse"}
        </p>
        <p className="text-xs text-[#7b7266] font-mono">PDF up to 50 MB</p>
        <Input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleInputChange}
          className="hidden"
        />
      </div>

      {error && (
        <Alert variant="destructive" className="bg-[#dc2626]/5 border-[#dc2626]/20 text-[#dc2626]">
          <AlertCircle className="h-4 w-4" strokeWidth={1.5} />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
