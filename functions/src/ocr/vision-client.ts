import vision from "@google-cloud/vision";
import * as functions from "firebase-functions";

const client = new vision.ImageAnnotatorClient();

export interface OcrResult {
  fullText: string;
  confidence: number;
  blocks: TextBlock[];
}

export interface TextBlock {
  text: string;
  confidence: number;
  boundingBox: { x: number; y: number }[];
}

/**
 * Sends an image stored in GCS to Google Cloud Vision API for text detection.
 * Uses document text detection for better receipt OCR accuracy.
 */
export async function extractTextFromImage(
  bucketName: string,
  filePath: string
): Promise<OcrResult> {
  const gcsUri = `gs://${bucketName}/${filePath}`;

  functions.logger.info("Sending image to Vision API", { gcsUri });

  const [result] = await client.documentTextDetection({
    image: { source: { imageUri: gcsUri } },
    imageContext: {
      languageHints: ["en"],
    },
  });

  const fullTextAnnotation = result.fullTextAnnotation;

  if (!fullTextAnnotation || !fullTextAnnotation.text) {
    functions.logger.warn("No text detected in image", { gcsUri });
    return { fullText: "", confidence: 0, blocks: [] };
  }

  const blocks: TextBlock[] = [];
  let totalConfidence = 0;
  let blockCount = 0;

  for (const page of fullTextAnnotation.pages || []) {
    for (const block of page.blocks || []) {
      const blockText = (block.paragraphs || [])
        .flatMap((p) => p.words || [])
        .map((w) =>
          (w.symbols || []).map((s) => s.text || "").join("")
        )
        .join(" ");

      const blockConfidence = block.confidence || 0;
      totalConfidence += blockConfidence;
      blockCount++;

      blocks.push({
        text: blockText,
        confidence: blockConfidence,
        boundingBox: (block.boundingBox?.vertices || []).map((v) => ({
          x: v.x || 0,
          y: v.y || 0,
        })),
      });
    }
  }

  const avgConfidence = blockCount > 0 ? totalConfidence / blockCount : 0;

  functions.logger.info("Vision API text extraction complete", {
    textLength: fullTextAnnotation.text.length,
    blockCount,
    avgConfidence: avgConfidence.toFixed(3),
  });

  return {
    fullText: fullTextAnnotation.text,
    confidence: avgConfidence,
    blocks,
  };
}
