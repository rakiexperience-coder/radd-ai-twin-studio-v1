
import { GoogleGenAI, Modality } from "@google/genai";
import { AspectRatio } from "../types";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

/**
 * Generates images based on a reference image and a detailed prompt using an identity-locked technique.
 * It uses a primary prompt for high quality and a softer, artistic retry prompt if the first is blocked.
 * @param base64Image The base64 encoded reference image string.
 * @param mimeType The MIME type of the image.
 * @param prompt The user's creative prompt.
 * @param numberOfImages The number of images to generate.
 * @param aspectRatio The aspect ratio for the images.
 * @returns A promise that resolves to an array of base64 image strings.
 */
export const generateImages = async (
  base64Image: string,
  mimeType: string,
  prompt: string,
  numberOfImages: number,
  aspectRatio: AspectRatio
): Promise<string[]> => {
  const imagePart = {
    inlineData: {
      data: base64Image,
      mimeType: mimeType,
    },
  };

  const generatedImages: string[] = [];

  for (let i = 0; i < numberOfImages; i++) {
    const primaryPrompt = `
**Creative Brief:**
**Task:** Generate a new, artistic, editorial-style photograph.
**Reference Image:** Use the provided photo strictly for subject identity and facial feature preservation.
**Scene & Style:** The creative concept is: "${prompt}". The style should be high-end, professional, and visually compelling.
**Important:** Do not replicate the background or clothing from the reference. Create a completely new image based on the scene description. The final output must have an aspect ratio of ${aspectRatio}.
`;

    const retryPrompt = `
**Creative Brief (Artistic Interpretation):**
**Task:** Generate a stylized, elegant artwork inspired by the reference photo.
**Reference Image:** Use for identity resemblance only. The goal is an artistic piece, not a photograph.
**Scene & Style:** The creative concept is: "${prompt}". Focus on mood, lighting, and composition. A painterly or illustrative quality is acceptable.
**Important:** The result must be a new creation, not an edit. The final output must have an aspect ratio of ${aspectRatio}.
`;

    try {
      // First attempt with the primary, high-fidelity prompt
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [imagePart, { text: primaryPrompt }] },
        config: {
          responseModalities: [Modality.IMAGE],
          temperature: 0.4, // Lower temperature for more controlled, high-quality output
        },
      });

      const candidate = response.candidates?.[0];

      if (!candidate || (candidate.finishReason && candidate.finishReason !== 'STOP')) {
        const reason = candidate?.finishReason || 'Unknown reason';
        throw new Error(`Primary generation blocked: ${reason}`); // Trigger the catch block for a retry
      }

      const imageResponsePart = candidate.content?.parts?.find(part => part.inlineData);
      if (imageResponsePart?.inlineData) {
        generatedImages.push(imageResponsePart.inlineData.data);
      } else {
        throw new Error('No image data in successful primary response.');
      }
    } catch (error) {
      console.warn('Primary generation failed, attempting retry with a softer prompt...', error);
      
      // Second attempt (retry) with the softer, artistic prompt
      const retryResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [imagePart, { text: retryPrompt }] },
        config: {
          responseModalities: [Modality.IMAGE],
          temperature: 0.5, // Slightly higher temp for more creative interpretation
        },
      });
      
      const retryCandidate = retryResponse.candidates?.[0];
      
      if (!retryCandidate || (retryCandidate.finishReason && retryCandidate.finishReason !== 'STOP')) {
        console.error('Gemini rejected retry request: ', JSON.stringify(retryResponse, null, 2));
        const reason = retryCandidate?.finishReason || 'Unknown reason';
        // If the retry also fails, throw the final error to be displayed in the UI
        throw new Error(`Image generation was blocked even after a retry. Reason: ${reason}.`);
      }
      
      const retryImageResponsePart = retryCandidate.content?.parts?.find(part => part.inlineData);
      if (retryImageResponsePart?.inlineData) {
        generatedImages.push(retryImageResponsePart.inlineData.data);
      } else {
        throw new Error('No image data in successful retry response.');
      }
    }
  }

  if (generatedImages.length !== numberOfImages) {
    throw new Error(`Image generation failed to produce all requested images. Expected ${numberOfImages}, but got ${generatedImages.length}.`);
  }
  
  return generatedImages;
};
