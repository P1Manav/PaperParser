const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/$/, "")

export interface GenerationRequest {
  file: File
  outputType: "presentation" | "podcast"
  settings: {
    AlexVoice?: string
    AveryVoice?: string
    quality?: string
    template?: string
    length?: string
  }
  userId: string
}

export interface GenerationResponse {
  message: string
  generationId: string
  status: string
}

export interface GenerationStatus {
  id: string
  user_id: string
  type: "podcast" | "presentation" | string
  title: string
  original_file_name: string
  original_file_url?: string
  download_url?: string
  status: "processing" | "completed" | "failed"
  settings: Record<string, string>
  duration?: string
  slides?: number
  file_size?: number
  error?: string
  created_at: string
  updated_at: string
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = await response.json()
    return data.error || data.details || fallback
  } catch {
    return fallback
  }
}

export const generateContent = async (request: GenerationRequest): Promise<GenerationResponse> => {
  const formData = new FormData()
  formData.append("file", request.file)
  formData.append("outputType", request.outputType)
  formData.append("userId", request.userId)
  formData.append("settings", JSON.stringify(request.settings))

  const response = await fetch(`${API_BASE_URL}/api/upload`, {
    method: "POST",
    body: formData,
  })

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Failed to generate content"))
  }

  return response.json()
}

export const getGenerationStatus = async (generationId: string): Promise<GenerationStatus> => {
  const response = await fetch(`${API_BASE_URL}/api/generation/${generationId}`)

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Failed to get generation status"))
  }

  return response.json()
}

export const getUserGenerations = async (userId: string): Promise<GenerationStatus[]> => {
  const response = await fetch(`${API_BASE_URL}/api/user/${userId}/generations`)

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Failed to get user generations"))
  }

  return response.json()
}

export const deleteGeneration = async (generationId: string, userId: string): Promise<void> => {
  const response = await fetch(`${API_BASE_URL}/api/generation/${generationId}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ userId }),
  })

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, "Failed to delete generation"))
  }
}

// Polling function to check generation status
export const pollGenerationStatus = async (
  generationId: string,
  onUpdate: (status: GenerationStatus) => void,
  maxAttempts = 180,
  interval = 5000,
): Promise<GenerationStatus> => {
  let attempts = 0

  return new Promise((resolve, reject) => {
    const poll = async () => {
      try {
        attempts++
        const status = await getGenerationStatus(generationId)
        onUpdate(status)

        if (status.status === "completed" || status.status === "failed") {
          resolve(status)
          return
        }

        if (attempts >= maxAttempts) {
          reject(new Error("Generation timeout"))
          return
        }

        setTimeout(poll, interval)
      } catch (error) {
        reject(error)
      }
    }

    poll()
  })
}
