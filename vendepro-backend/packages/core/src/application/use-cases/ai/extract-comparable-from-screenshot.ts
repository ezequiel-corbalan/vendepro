import type { AIService, ComparablePropertyData, ListingOperation } from '../../ports/services/ai-service'

export interface ExtractComparableFromScreenshotInput {
  imageBase64: string
  mimeType?: string
  /** 'alquiler' lee monto y moneda tal cual están publicados. Default: venta. */
  operation?: ListingOperation
}

export class ExtractComparableFromScreenshotUseCase {
  constructor(private readonly ai: AIService) {}

  async execute(input: ExtractComparableFromScreenshotInput): Promise<ComparablePropertyData> {
    if (!input.imageBase64 || input.imageBase64.trim().length === 0) {
      const err = new Error('imageBase64 is required') as Error & { statusCode: number }
      err.statusCode = 400
      throw err
    }
    if (input.operation === 'alquiler') {
      return await this.ai.extractComparableFromScreenshot(input.imageBase64, input.mimeType, 'alquiler')
    }
    return await this.ai.extractComparableFromScreenshot(input.imageBase64, input.mimeType)
  }
}
