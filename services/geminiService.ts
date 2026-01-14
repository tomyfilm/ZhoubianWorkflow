
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { StoryboardItem, DialogueItem, SceneDetail, CharacterDetail } from '../types';

// Helper to get client
const getAiClient = () => {
  // Priority: 1. LocalStorage (User Custom) 2. Environment Variable (Deployment Default)
  const apiKey = localStorage.getItem('gemini_api_key') || process.env.API_KEY;
  
  if (!apiKey) {
    throw new Error("API_KEY is missing. Please click the 🔑 button in the top-left corner to set your Gemini API Key.");
  }
  return new GoogleGenAI({ apiKey });
};

// --- ERROR HANDLING HELPER ---
const parseGeminiError = (error: any): Error => {
  let message = "An unknown error occurred.";

  if (error instanceof Error) {
      message = error.message;
  } else if (typeof error === 'string') {
      message = error;
  } else if (typeof error === 'object' && error !== null) {
      // Handle non-standard error objects
      if ((error as any).message) {
          message = (error as any).message;
      } else {
          try {
              message = JSON.stringify(error);
          } catch (e) {
              message = String(error);
          }
      }
  }
  
  // Try to parse if it's a JSON string in the message
  try {
      if (typeof message === 'string' && message.trim().startsWith('{')) {
          const jsonErr = JSON.parse(message);
          if (jsonErr.error) {
              message = jsonErr.error.message || message;
              if (jsonErr.error.code === 429 || jsonErr.error.status === 'RESOURCE_EXHAUSTED') {
                  return new Error("Quota Exceeded (429): You have reached the usage limit for this model. Please wait or check your billing plan.");
              }
          }
      }
  } catch (e) {
      // ignore parsing failed, use original message
  }

  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    return new Error("Quota Exceeded (429): You have reached the usage limit. Please wait a moment or check your billing.");
  } else if (message.includes('403') || message.includes('PERMISSION_DENIED')) {
    return new Error("Permission Denied (403): Check your API Key and ensure it has access to the selected model.");
  } else if (message.includes('404') || message.includes('NOT_FOUND') || message.includes('Requested entity was not found')) {
      // Keep generic 404, but specific Veo handling is done in the function
    return new Error("Model Not Found (404): The selected model is not available. Try switching models or checking API key permissions.");
  } else if (message.includes('503') || message.includes('UNAVAILABLE')) {
    return new Error("Service Unavailable (503): The AI service is temporarily overloaded. Please try again in a few seconds.");
  }

  return new Error(message);
};

// --- SCHEMAS ---

// New Schema for Step 1: Script Only
const SCRIPT_ONLY_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    script: {
      type: Type.STRING,
      description: "The FULL, VERBATIM screenplay. Write every scene, every line of dialogue, and every action beat. DO NOT SUMMARIZE. DO NOT USE PLACEHOLDERS.",
    },
  },
  required: ["script"],
};

const ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    scenes: {
      type: Type.ARRAY,
      description: "List of unique scenes found in the script.",
      items: {
        type: Type.OBJECT,
        properties: {
          location: { type: Type.STRING, description: "The setting name (e.g. INT. KITCHEN)" },
          time: { type: Type.STRING, description: "Time of day or season (e.g. DAY, WINTER MORNING)" },
          atmosphere: { type: Type.STRING, description: "Visual atmosphere, lighting, mood, and static details. DO NOT include character actions or plot events in the atmosphere description. Focus purely on the environment. " }
        },
        required: ["location", "time", "atmosphere"]
      }
    },
    characters: {
      type: Type.ARRAY,
      description: "List of unique characters found in the script.",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          appearance: { type: Type.STRING, description: "Physical characteristics, age, face, build." },
          clothing: { type: Type.STRING, description: "Costume, style of dress, accessories." },
          personality: { type: Type.STRING, description: "Internal personality traits, vibes, behavior patterns." }
        },
        required: ["name", "appearance", "clothing", "personality"]
      }
    }
  }
};

const DERIVED_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    storyboard: {
      type: Type.ARRAY,
      description: "A professional shot list / storyboard breakdown matching the provided script.",
      items: {
        type: Type.OBJECT,
        properties: {
          scene: { type: Type.INTEGER },
          shot: { 
            type: Type.INTEGER,
            description: "The specific shot number. MUST BE SEQUENTIAL (1, 2, 3...). DO NOT SKIP NUMBERS." 
          },
          description: { type: Type.STRING, description: "Visual description of the shot." },
          camera: { type: Type.STRING, description: "Camera angle, movement, or lens choice." },
          audio: { type: Type.STRING, description: "Sound effects or key audio cues." },
        },
        required: ["scene", "shot", "description", "camera"],
      },
    },
    dialogue: {
      type: Type.ARRAY,
      description: "A clean list of all dialogue lines extracted from the script.",
      items: {
        type: Type.OBJECT,
        properties: {
          character: { type: Type.STRING },
          line: { type: Type.STRING },
          emotion: { type: Type.STRING, description: "The emotional subtext or delivery instruction." },
        },
        required: ["character", "line"],
      },
    },
  },
  required: ["storyboard", "dialogue"],
};

const TRANSLATION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    dialogue: {
      type: Type.ARRAY,
      description: "Translated dialogue lines.",
      items: {
        type: Type.OBJECT,
        properties: {
          character: { type: Type.STRING },
          line: { type: Type.STRING },
          emotion: { type: Type.STRING },
        },
        required: ["character", "line"],
      },
    },
  },
  required: ["dialogue"],
};

// --- FUNCTIONS ---

export const generateCreativeContent = async (
  prompt: string,
  duration: string = "5",
  modelName: string = 'gemini-3-flash-preview'
): Promise<{
  script: string;
  storyboard: StoryboardItem[];
  dialogue: DialogueItem[];
}> => {
  try {
    const ai = getAiClient();
    const targetMinutes = parseInt(duration) || 5;
    // Standard estimation: 1 page per minute
    const estimatedPages = targetMinutes; 

    // --- PHASE 1: GENERATE SCRIPT ONLY ---
    // We split this into two calls. 
    // Call 1 focuses purely on writing the text to prevent truncation/omission.
    
    const scriptSystemInstruction = `You are an elite Screenwriter for Netflix/HBO/A24 productions.
    Your task is to take a concept and write a FULL, AWARD-WINNING SCREENPLAY.
    
    TARGET DURATION: ${targetMinutes} minutes.
    TARGET LENGTH: Approx ${estimatedPages} pages of standard screenplay format.
    
    **LANGUAGE RULE (CRITICAL)**:
    - **DETECT THE LANGUAGE of the input prompt.**
    - **IF THE PROMPT IS IN CHINESE (中文), THE ENTIRE SCREENPLAY MUST BE IN CHINESE (中文).**
    - **IF THE PROMPT IS IN ENGLISH, THE SCREENPLAY MUST BE IN ENGLISH.**
    - Maintain standard screenplay format regardless of language.

    **STYLE & TONE GUIDELINES (HOLLYWOOD STANDARD):**
    1.  **"SHOW, DON'T TELL"**: Do not write internal thoughts or exposition. Reveal character through action and subtext. 
        *   *Bad*: "John felt sad."
        *   *Good*: "John stares at the cold coffee. A muscle in his jaw tightens."
    2.  **DIALOGUE**: Must be natural, subtext-heavy, and distinct for each character. Avoid "on-the-nose" exposition. Real people don't say exactly what they mean. Use interruptions, overlapping speech, and silence.
    3.  **ACTION LINES**: Use present tense. Be visceral and specific. Use strong verbs. Focus on visual details that suggest atmosphere and mood. "The car explodes" is better than "The car blows up."
    4.  **PACING**: Maintain a tight narrative rhythm. Every scene must advance the plot or deepen character. No filler.
    5.  **STRUCTURE**: Ensure a complete, satisfying story arc (Inciting Incident -> Rising Action -> Climax -> Resolution) fitting the ${targetMinutes}-minute timeframe.
    
    **CRITICAL RULES:**
    1.  **NO SUMMARIZATION**: Write out EVERY scene, EVERY line of dialogue, and EVERY action.
    2.  **NO SHORTCUTS**: Do NOT use phrases like "Montage of...", "Scenes 4-10 omitted", or "They talk for a while". Write the actual content.
    3.  **FORMAT**: Use standard screenplay Markdown (sluglines, character names centered-ish, dialogue).
    `;

    const scriptResponse = await ai.models.generateContent({
      model: modelName,
      contents: `CONCEPT: ${prompt}\n\nWrite the full screenplay now.`,
      config: {
        systemInstruction: scriptSystemInstruction,
        responseMimeType: "application/json",
        responseSchema: SCRIPT_ONLY_SCHEMA,
        // Increase max output tokens to ensure full script generation
        maxOutputTokens: 8192, 
        thinkingConfig: { thinkingBudget: 0 } 
      },
    });

    const scriptText = JSON.parse(scriptResponse.text || "{}").script;

    if (!scriptText) throw new Error("Failed to generate script text.");

    // --- PHASE 2: DERIVE STORYBOARD & DIALOGUE ---
    // Now we use the specialized function to breakdown the script we just created.
    // This ensures the storyboard matches the script exactly and fixes the "skipped numbers" issue
    // because updateDerivedContent is optimized for strict sequential extraction.
    
    const derivedData = await updateDerivedContent(scriptText, modelName);

    return {
      script: scriptText,
      storyboard: derivedData.storyboard,
      dialogue: derivedData.dialogue,
    };

  } catch (error: any) {
    console.error("Gemini Creative Workflow Error:", error);
    throw parseGeminiError(error);
  }
};

export const analyzeScript = async (
  scriptContent: string,
  modelName: string = 'gemini-3-flash-preview'
): Promise<{
  scenes: SceneDetail[];
  characters: CharacterDetail[];
}> => {
  try {
    const ai = getAiClient();
    const systemInstruction = `You are a script breakdown specialist. Analyze the provided screenplay text.
    
    1. **Scenes**: Identify every unique location and time setting. Combine distinct locations with their time/season. For each, describe the *atmosphere* (lighting, mood, weather, set dressing). IMPORTANT: Do NOT include character actions or plot events in the atmosphere description. Focus purely on the environment.
    2. **Characters**: Identify every unique character. For each, provide details on 'appearance' (physical), 'clothing' (style of dress), and 'personality' (internal traits).
    
    **LANGUAGE RULE (CRITICAL)**: 
    - The output fields (location, atmosphere, appearance, clothing, personality) MUST be in the SAME LANGUAGE as the provided script.
    - If the script is Chinese, ALL descriptions MUST be in Chinese.
    `;

    const response = await ai.models.generateContent({
      model: modelName,
      contents: scriptContent,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: ANALYSIS_SCHEMA,
        thinkingConfig: { thinkingBudget: 0 }
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response generated from Gemini.");
    
    const data = JSON.parse(text);
    return {
      scenes: data.scenes || [],
      characters: data.characters || []
    };

  } catch (error: any) {
    console.error("Gemini Analysis Error:", error);
    throw parseGeminiError(error);
  }
};

export const updateDerivedContent = async (
  scriptContent: string,
  modelName: string = 'gemini-3-flash-preview'
): Promise<{
  storyboard: StoryboardItem[];
  dialogue: DialogueItem[];
}> => {
  try {
    const ai = getAiClient();
    const systemInstruction = `You are a script supervisor. Your task is to analyze the provided screenplay text and generate:
    1. **Storyboard**: A shot list that visualizes the script.
       - **STRICT SEQUENTIAL ORDER**: Output Shot 1, Shot 2, Shot 3... precisely. DO NOT SKIP NUMBERS.
       - Break down every action line into at least one shot.
    2. **Dialogue**: An exact extraction of dialogue lines.

    **LANGUAGE RULE (CRITICAL)**: 
    - The output fields (description, camera, audio, line, emotion) MUST be in the SAME LANGUAGE as the source script.
    - If the script is in Chinese, the Storyboard descriptions and Dialogue lines MUST be in Chinese.
    `;

    const response = await ai.models.generateContent({
      model: modelName,
      contents: scriptContent,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: DERIVED_SCHEMA,
        thinkingConfig: { thinkingBudget: 0 }
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response generated.");

    const data = JSON.parse(text);
    return {
      storyboard: data.storyboard || [],
      dialogue: data.dialogue || [],
    };

  } catch (error: any) {
    console.error("Gemini Sync Error:", error);
    throw parseGeminiError(error);
  }
};

export const translateDialogue = async (
    dialogue: DialogueItem[],
    targetLanguage: string,
    modelName: string = 'gemini-3-flash-preview'
): Promise<DialogueItem[]> => {
    try {
        const ai = getAiClient();
        const systemInstruction = `You are a specialized film localization expert and screenwriting adapter. 
        Your task is to adapt the provided dialogue (likely from Chinese) into naturally spoken ${targetLanguage}.
        
        STRICT GUIDELINES FOR "SPOKEN" QUALITY:
        1. **AVOID "TRANSLATIONESE"**: The result must NOT sound like a direct translation. It must sound like it was originally written in ${targetLanguage} by a native screenwriter.
        2. **COLLOQUIALISM & SLANG**: Use contractions (e.g., "don't" instead of "do not"), slang, sentence fragments, and interjections common in real speech.
        3. **CULTURAL ADAPTATION**: If the Chinese source uses a 4-character idiom (Chengyu) or culturally specific metaphor, replace it with a natural, equivalent ${targetLanguage} phrase that conveys the same *feeling*, not a literal definition.
        4. **ACTABILITY**: The lines must be easy for an actor to say. Prioritize flow, rhythm, and emotional punch over grammatical perfection.
        5. **SUBTEXT**: Preserve the emotional subtext found in the 'emotion' field, but express it through word choice in ${targetLanguage}.
        
        FORMAT:
        - Keep the character names.
        - Translate the 'line' into the localized spoken version.
        - Translate the 'emotion' tag to help actors understand context in ${targetLanguage}.
        `;

        const response = await ai.models.generateContent({
            model: modelName,
            contents: JSON.stringify(dialogue),
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                responseSchema: TRANSLATION_SCHEMA,
                thinkingConfig: { thinkingBudget: 0 }
            }
        });

        const text = response.text;
        if (!text) throw new Error("No response generated.");

        const data = JSON.parse(text);
        return data.dialogue || [];

    } catch (error: any) {
        console.error("Gemini Translation Error:", error);
        throw parseGeminiError(error);
    }
};

export const translateLine = async (
    line: string,
    character: string,
    targetLanguage: string,
    modelName: string = 'gemini-3-flash-preview'
): Promise<string> => {
    try {
        const ai = getAiClient();
        const systemInstruction = `You are a specialized film localization expert.
        Translate the following dialogue line for character "${character}" into naturally spoken ${targetLanguage}.
        Return ONLY the translated line text. No quotes, no explanations.
        Style: Colloquial, spoken, natural.
        `;

        const response = await ai.models.generateContent({
            model: modelName,
            contents: line,
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "text/plain",
                thinkingConfig: { thinkingBudget: 0 }
            }
        });

        return response.text?.trim() || "";
    } catch (error: any) {
        console.error("Gemini Single Line Translation Error:", error);
        throw parseGeminiError(error);
    }
};

export const analyzeStyle = async (
    imageBase64: string
): Promise<string> => {
    try {
        const ai = getAiClient();
        const parts: any[] = [];

        const matches = imageBase64.match(/^data:(.+);base64,(.+)$/);
        if (!matches) {
            throw new Error("Invalid image data");
        }

        parts.push({
            inlineData: {
                mimeType: matches[1],
                data: matches[2]
            }
        });

        const prompt = `
        [TASK: VISUAL STYLE EXTRACTION]
        
        Role: Art Director / Curator.
        
        Goal: Analyze the provided image and extract ONLY its artistic style, medium, and rendering characteristics.
        
        INSTRUCTIONS:
        1. **IGNORE CONTENT**: Do NOT describe the subject (e.g., "a woman holding a cup", "a car on a road").
        2. **FOCUS ON**: 
           - **Medium**: (e.g., Oil painting, 3D Render, Anime, Polaroid photo, Pencil Sketch, Watercolor)
           - **Lighting**: (e.g., Chiaroscuro, Neon Noir, Flat lighting, Soft volumetric, Cinematic)
           - **Texture/Stroke**: (e.g., Thick impasto, Clean vector lines, Film grain, Plastic glossy)
           - **Engine/Look**: (e.g., Unreal Engine 5, Pixar style, Studio Ghibli, 1980s Vintage, Cyberpunk)
           - **Color Palette**: (e.g., Monochromatic, Pastel, High contrast, Muted earth tones)
        
        OUTPUT FORMAT:
        English keywords describing the style, followed by Chinese translation/explanation in brackets.
        Example: "Oil painting style (油画风格), thick brushstrokes (厚涂笔触), moody chiaroscuro lighting (明暗对比强烈的氛围光), warm golden palette (暖金色调)."
        `;

        parts.push({ text: prompt });

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-image",
            contents: { parts: parts },
        });

        return response.text?.trim() || "Style analysis failed.";

    } catch (error: any) {
        console.error("Style Analysis Error:", error);
        throw parseGeminiError(error);
    }
};

export const analyzeColorPalette = async (
  input: string,
  mode: 'image' | 'text'
): Promise<{ hex: string; name: string }[]> => {
  try {
    const ai = getAiClient();
    let contents: any;

    if (mode === 'image') {
       const matches = input.match(/^data:(.+);base64,(.+)$/);
        if (!matches) throw new Error("Invalid image data");
        contents = {
            parts: [
                { inlineData: { mimeType: matches[1], data: matches[2] } },
                { text: "Analyze the color palette of this image. Return a JSON array of the 5 most dominant colors with their hex codes and descriptive names. Format: [{ \"hex\": \"#RRGGBB\", \"name\": \"Color Name\" }]" }
            ]
        };
    } else {
        contents = `Analyze the typical color palette associated with the visual style of: "${input}". Return a JSON array of 5 representative colors with hex codes and names. Format: [{ "hex": "#RRGGBB", "name": "Color Name" }]`;
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash", // Using flash for reliable multimodal/json
      contents: contents,
      config: {
          responseMimeType: "application/json",
          responseSchema: {
              type: Type.ARRAY,
              items: {
                  type: Type.OBJECT,
                  properties: {
                      hex: { type: Type.STRING },
                      name: { type: Type.STRING }
                  }
              }
          }
      }
    });

    return JSON.parse(response.text || "[]");
  } catch (error: any) {
    console.error("Color Analysis Error:", error);
    return []; // Return empty on error to not break flow
  }
};

export const extractStyleDescription = async (
    mode: 'image' | 'text',
    input: string
): Promise<string> => {
    try {
        const ai = getAiClient();
        
        if (mode === 'image') {
            return await analyzeStyle(input);
        } else {
            // Text Mode: Hallucinate/Retrieve style based on IP name or description
            const response = await ai.models.generateContent({
                model: "gemini-3-flash-preview",
                contents: input,
                config: {
                    systemInstruction: `
                    You are an expert Visual Stylist and Art Director for film and media.
                    
                    TASK:
                    Based on the user's input (which might be a movie title, a director's name, a genre, or an abstract concept), 
                    describe the defining **VISUAL STYLE** in a format suitable for an image generation prompt.
                    
                    INPUT: "${input}"
                    
                    INSTRUCTIONS:
                    1. Identify the subject (e.g., if "Blade Runner 2049", think Roger Deakins, neon, fog, brutalism).
                    2. EXTRACT keywords regarding:
                       - **Lighting** (e.g., Neon-noir, Chiaroscuro, High-key, Naturalistic)
                       - **Color Palette** (e.g., Teal and Orange, Monochromatic, Vibrant, Desaturated)
                       - **Composition/Camera** (e.g., Wide symmetry, Handheld, Anamorphic lens flare)
                       - **Texture/Medium** (e.g., 35mm Film Grain, Digital Sharpness, Oil Painting, Watercolor)
                    3. **IGNORE PLOT**. Focus ONLY on the look.
                    
                    OUTPUT FORMAT:
                    Comma-separated descriptive keywords and phrases.
                    CRITICAL: Add Chinese translation/annotation in brackets for each main keyword.
                    Example Output: "Roger Deakins cinematography (罗杰·迪金斯摄影风格), atmospheric fog (氛围雾气), neon cyan and orange palette (霓虹青橙色调), brutalist architecture (野兽派建筑), high contrast (高对比度)."
                    `,
                    thinkingConfig: { thinkingBudget: 0 }
                }
            });
            return response.text?.trim() || "Style retrieval failed.";
        }
    } catch (error: any) {
        console.error("Style Extraction Error:", error);
        throw parseGeminiError(error);
    }
};

export const generateImage = async (
    prompt: string,
    modelName: string = 'gemini-2.5-flash-image',
    referenceImageUrl?: string,
    extraReferences?: string[],
    aspectRatio: string = '1:1'
): Promise<string> => {
    try {
        const ai = getAiClient();
        const parts: any[] = [];
        
        // Add reference image if provided (for image-to-image consistency)
        if (referenceImageUrl) {
             const matches = referenceImageUrl.match(/^data:(.+);base64,(.+)$/);
             if (matches) {
                 parts.push({
                    inlineData: {
                        mimeType: matches[1],
                        data: matches[2]
                    }
                 });
             }
        }

        // Add extra references for style/content control
        if (extraReferences && extraReferences.length > 0) {
            for (const ref of extraReferences) {
                 const matches = ref.match(/^data:(.+);base64,(.+)$/);
                 if (matches) {
                     parts.push({
                        inlineData: {
                            mimeType: matches[1],
                            data: matches[2]
                        }
                     });
                 }
            }
        }

        parts.push({ text: prompt });

        // Map generic ratio strings to Gemini format if necessary, though 1:1, 16:9 etc are standard
        // Gemini API expects: "1:1", "3:4", "4:3", "9:16", "16:9"
        
        const response = await ai.models.generateContent({
            model: modelName,
            contents: {
                parts: parts
            },
            config: {
                imageConfig: {
                    aspectRatio: aspectRatio,
                }
            }
        });

        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
                return `data:image/png;base64,${part.inlineData.data}`;
            }
        }
        
        throw new Error("No image generated.");
    } catch (error: any) {
        console.error("Gemini Image Generation Error:", error);
        throw parseGeminiError(error);
    }
};

export const generateMultimodalPreview = async (
    shotDescription: string,
    sceneImage?: string,
    protagonistImage?: string,
    supportImage?: string,
    aspectRatio: string = '16:9',
    modelName: string = 'gemini-3-pro-image-preview', // Defaulting to high res model
    mainCharName?: string,
    supportCharName?: string
): Promise<string> => {
    try {
        const ai = getAiClient();
        const parts: any[] = [];
        
        // Determine Mode: Creation or Refinement (Editing)
        const isRefinement = !!sceneImage;

        let prompt = isRefinement 
            ? `[TASK: COMPUTATIONAL PHOTOGRAPHY - RE-RENDERING]\n\n`
            : `[TASK: CINEMATIC COMPOSITION]\n\n`;
        
        prompt += `CONTENT DESCRIPTION: ${shotDescription}\n\n`;
        
        if (isRefinement) {
            const matches = sceneImage!.match(/^data:(.+);base64,(.+)$/);
            if (matches) {
                parts.push({ inlineData: { mimeType: matches[1], data: matches[2] } });
                prompt += `INPUT IMAGE (CONTENT REFERENCE):
                - Use this image as the BASE for composition, pose, and lighting.
                - KEEP: Character identity, pose, clothing, environment layout, lighting colors.
                - MODIFY: You MUST apply the description instructions to this base.\n`;
            }
        } else {
            prompt += "INSTRUCTIONS: Compose a cinematic frame based on the description.\n";
        }

        if (protagonistImage) {
            const matches = protagonistImage.match(/^data:(.+);base64,(.+)$/);
            if (matches) {
                parts.push({ inlineData: { mimeType: matches[1], data: matches[2] } });
                const identityLabel = mainCharName ? `named '${mainCharName}'` : "Main Character";
                prompt += `REFERENCE (${identityLabel}): Use this face/character design.\n`;
            }
        }

        if (supportImage) {
            const matches = supportImage.match(/^data:(.+);base64,(.+)$/);
            if (matches) {
                parts.push({ inlineData: { mimeType: matches[1], data: matches[2] } });
                const identityLabel = supportCharName ? `named '${supportCharName}'` : "Secondary Character";
                prompt += `REFERENCE (${identityLabel}): Use this face/character design.\n`;
            }
        }

        prompt += "\nSTYLE: Photorealistic, cinematic lighting, 8k resolution. NO TEXT overlays.";

        parts.push({ text: prompt });

        // Map generic aspect ratios to Gemini API format if necessary
        let configRatio = aspectRatio;
        if (aspectRatio === '2.39:1') configRatio = '16:9'; 

        // Determine image size based on model
        let imageSize: string | undefined = undefined;
        if (modelName.includes('pro-image')) {
            imageSize = '2K'; 
        }

        const response = await ai.models.generateContent({
            model: modelName,
            contents: { parts: parts },
            config: {
                imageConfig: {
                    aspectRatio: configRatio,
                    imageSize: imageSize
                }
            }
        });

        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
                return `data:image/png;base64,${part.inlineData.data}`;
            }
        }
        throw new Error("Preview generation failed.");
    } catch (error: any) {
        console.error("Multimodal Preview Error:", error);
        throw parseGeminiError(error);
    }
}

export const generateVideo = async (
    previewImageUrl: string,
    prompt: string,
    modelName: string = 'veo-3.1-fast-generate-preview'
): Promise<string> => {
    const attemptGen = async (retryCount = 0): Promise<string> => {
        try {
            const ai = getAiClient();
            
            const matches = previewImageUrl.match(/^data:(.+);base64,(.+)$/);
            if (!matches) throw new Error("Invalid preview image data");

            // Use the generated still as the starting frame (image-to-video)
            let operation = await ai.models.generateVideos({
                model: modelName,
                image: {
                    mimeType: matches[1],
                    imageBytes: matches[2]
                },
                prompt: prompt + " Cinematic movement, high quality.",
                config: {
                    numberOfVideos: 1,
                    // Fixed to 720p 16:9 for fast preview for now, or parameterized later
                    resolution: '720p',
                    aspectRatio: '16:9' 
                }
            });

            // Polling loop
            while (!operation.done) {
                await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5s
                operation = await ai.operations.getVideosOperation({ operation: operation });
            }

            const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
            if (!videoUri) throw new Error("No video URI returned.");

            // Fetch the actual bytes using the API key
            // Note: getAiClient verifies apiKey exists in env or localStorage
            const apiKey = localStorage.getItem('gemini_api_key') || process.env.API_KEY;
            const videoResponse = await fetch(`${videoUri}&key=${apiKey}`);
            if (!videoResponse.ok) throw new Error("Failed to download video bytes");
            
            const blob = await videoResponse.blob();
            return URL.createObjectURL(blob);
        } catch (e: any) {
             let errString = "";
             if (e instanceof Error) {
                 errString = e.message;
             } else if (typeof e === 'object') {
                 try { errString = JSON.stringify(e); } catch { errString = String(e); }
             } else {
                 errString = String(e);
             }

             // Handle 429 / Quota Exceeded (Retry with backoff)
             if ((errString.includes("429") || errString.includes("RESOURCE_EXHAUSTED")) && retryCount < 3) {
                 const delay = Math.pow(2, retryCount) * 2000;
                 console.log(`Quota exceeded (429), retrying in ${delay}ms...`);
                 await new Promise(resolve => setTimeout(resolve, delay));
                 return attemptGen(retryCount + 1);
             }

             throw e;
        }
    };

    try {
        return await attemptGen(0);
    } catch (error: any) {
        console.error("Veo Video Gen Error:", error);
        throw parseGeminiError(error);
    }
}

// NEW: Standalone Interpretation Function
export const interpretDirectorSketch = async (
    inputImage: string,
    sketchImage: string,
    userPrompt: string,
    supplementalPrompt: string,
    focusInfo: string,
    endFrame?: string
): Promise<string> => {
    try {
        const ai = getAiClient();
        
        const imgMatches = inputImage.match(/^data:(.+);base64,(.+)$/);
        if (!imgMatches) throw new Error("Invalid input image format.");
        
        const visionParts: any[] = [];
        visionParts.push({ inlineData: { mimeType: imgMatches[1], data: imgMatches[2] } });
        
        const sketchMatches = sketchImage.match(/^data:(.+);base64,(.+)$/);
        if (sketchMatches) visionParts.push({ inlineData: { mimeType: sketchMatches[1], data: sketchMatches[2] } });

        let contextInfo = `
        Context:
        - Camera Instructions: "${userPrompt}"
        - Sketch Context / Supplement: "${supplementalPrompt}"
        - Focus: "${focusInfo}"
        `;

        if (endFrame) {
            contextInfo += `\n- Transition: A strict End Frame is provided. The video must transition from the input image to the end frame.`;
        }

        const visionPrompt = `
        [TASK: DIRECTOR'S INSTRUCTION INTERPRETATION]
        
        Inputs:
        1. Original Shot (Image 1)
        2. Director's Markup Overlay (Image 2) - Contains colored lines/arrows/shapes.
        
        ${contextInfo}
        
        Goal:
        Write a precise VIDEO GENERATION PROMPT for Veo.
        
        Instructions:
        1. Analyze the Markup in Image 2 relative to Image 1. 
        2. Interpret the drawings based on the Context. (e.g. Arrows often mean motion, circles mean focus/subject).
        3. Combine the markup intent with the Camera Instructions and Sketch Context.
        4. Describe the MOTION of the subject and the CAMERA movement.
        5. Include the lighting and atmosphere from the original shot.
        
        Output ONLY the final prompt text. No explanations.
        `;
        
        visionParts.push({ text: visionPrompt });

        const visionResponse = await ai.models.generateContent({
            model: "gemini-2.5-flash-image", 
            contents: { parts: visionParts },
        });
        
        return visionResponse.text || userPrompt;
    } catch (error: any) {
        console.error("Director Sketch Interpretation Error:", error);
        throw parseGeminiError(error);
    }
};

export const generateDirectedVideo = async (
    inputImage: string,
    sketchImage: string,
    userPrompt: string,
    supplementalPrompt: string,
    focusInfo: string,
    depthInfo: string, 
    bokehInfo: string, 
    statusCallback: (status: string) => void,
    endFrame?: string,
    aspectRatio: string = '16:9',
    resolution: '720p' | '1080p' = '720p',
    preGeneratedPrompt?: string // Optimization: Skip Vision call if provided
): Promise<{ videoUrl: string, interpretedPrompt: string }> => {
    try {
        const ai = getAiClient(); 
        
        const imgMatches = inputImage.match(/^data:(.+);base64,(.+)$/);
        if (!imgMatches) {
            throw new Error("Invalid input image format.");
        }

        let generatedPrompt = preGeneratedPrompt || "";

        // --- STEP 1: INTERPRETATION (Only run if no pre-generated prompt) ---
        if (!generatedPrompt) {
            statusCallback("Analyzing Director's sketch & intent...");
            generatedPrompt = await interpretDirectorSketch(
                inputImage,
                sketchImage,
                userPrompt,
                supplementalPrompt,
                focusInfo,
                endFrame
            );
            console.log("Interpreted Prompt (Auto):", generatedPrompt);
        } else {
            console.log("Using Cached Interpreted Prompt (Skipping Vision Call):", generatedPrompt);
            statusCallback("Using cached interpretation...");
        }

        // --- STEP 2: GENERATE VIDEO WITH VEO ---
        statusCallback(`Directing Scene (${resolution} Mode)...`);
        
        // Define Veo generation as a retriable function to handle Key Selection/404 errors AND 429
        const executeVeoGeneration = async (retryCount = 0): Promise<string> => {
            // Refresh Client (New instance for potentially updated key)
            const veoAi = getAiClient();

            // Map aspect ratio to safe values for Fast model
            // Fast model supports 16:9 and 9:16.
            let safeRatio = aspectRatio;
            if (safeRatio === '1:1' || safeRatio === '2.39:1') {
                safeRatio = '16:9'; // Default fallback
            }

            const config: any = {
                numberOfVideos: 1,
                resolution: resolution, // Use passed resolution
                aspectRatio: safeRatio
            };

            if (endFrame) {
                 const endMatches = endFrame.match(/^data:(.+);base64,(.+)$/);
                 if (endMatches) {
                     config.lastFrame = {
                         mimeType: endMatches[1],
                         imageBytes: endMatches[2]
                     };
                 }
            }

            try {
                let operation = await veoAi.models.generateVideos({
                    model: "veo-3.1-fast-generate-preview", // Keeping economical model
                    image: {
                        mimeType: imgMatches[1],
                        imageBytes: imgMatches[2]
                    },
                    prompt: generatedPrompt,
                    config: config
                });

                // Polling loop
                while (!operation.done) {
                    await new Promise(resolve => setTimeout(resolve, 5000));
                    operation = await veoAi.operations.getVideosOperation({ operation: operation });
                }
                
                const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
                if (!videoUri) throw new Error("No video URI returned.");

                const apiKey = localStorage.getItem('gemini_api_key') || process.env.API_KEY;
                const videoResponse = await fetch(`${videoUri}&key=${apiKey}`);
                if (!videoResponse.ok) throw new Error("Failed to download video bytes");
                
                const blob = await videoResponse.blob();
                return URL.createObjectURL(blob);
             } catch (innerError: any) {
                 let errString = "";
                 if (innerError instanceof Error) {
                     errString = innerError.message;
                 } else if (typeof innerError === 'object') {
                     try { errString = JSON.stringify(innerError); } catch { errString = String(innerError); }
                 } else {
                     errString = String(innerError);
                 }

                 // Check for 429 (Quota)
                 if ((errString.includes("429") || errString.includes("RESOURCE_EXHAUSTED")) && retryCount < 5) {
                     const baseDelay = 5000;
                     const exponential = Math.pow(2, retryCount) * 1000;
                     const delay = baseDelay + exponential; // 6s, 7s, 9s, 13s, 21s
                     
                     console.log(`Quota exceeded (429), retrying in ${delay}ms...`);
                     statusCallback(`Rate limit hit. Cooling down ${Math.round(delay/1000)}s... (Try ${retryCount+1}/5)`);
                     await new Promise(resolve => setTimeout(resolve, delay));
                     return executeVeoGeneration(retryCount + 1);
                 }

                 throw innerError;
             }
        }

        const finalVideoUrl = await executeVeoGeneration(0);
        return { videoUrl: finalVideoUrl, interpretedPrompt: generatedPrompt };

    } catch (error: any) {
        console.error("Director Video Gen Error:", error);
        throw parseGeminiError(error);
    }
}

export const analyzeShotStructure = async (
    imageBase64: string
): Promise<string> => {
    try {
        const ai = getAiClient();
        const parts: any[] = [];

        const matches = imageBase64.match(/^data:(.+);base64,(.+)$/);
        if (!matches) {
            throw new Error("Invalid image data");
        }

        parts.push({
            inlineData: {
                mimeType: matches[1],
                data: matches[2]
            }
        });

        const prompt = `
        [TASK: SCENE BLOCKING & CAMERA REVERSE ENGINEERING]
        
        Role: Cinematography Layout Engine.
        
        Goal: Deconstruct the image into a set of text instructions that would allow a generator to reconstruct the EXACT spatial layout and camera angle.
        
        ANALYSIS PRIORITY:
        1. **BLOCKING (POSITIONING)**: 
           - Precisely describe where subjects are in the X/Y/Z space. 
           - "Subject A is in the foreground left, facing right."
           - "Subject B is in the deep background center."
        2. **CAMERA GEOMETRY**:
           - "Camera is at knee height, looking up." (Low Angle)
           - "Camera is overhead, looking down." (High Angle)
           - "Camera is tilted." (Dutch)
        3. **FRAMING**:
           - "Close-up on face." vs "Wide shot showing full body and environment."
        
        CONSTRAINTS:
        - IGNORE style, lighting, colors, and specific character identity (gender/race).
        - OUTPUT format must be ready to paste into an image generator prompt.
        
        OUTPUT FORMAT:
        English keywords describing the composition, followed by Chinese translation in brackets.
        
        Example:
        Low angle shot from ground level, Subject centered and looming over camera, Wide 24mm lens distortion, Foreground element on bottom right. (低角度仰视，主体居中高耸，24mm广角畸变，右下角有前景).
        `;

        parts.push({ text: prompt });

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-image", // Fast analysis
            contents: { parts: parts },
        });

        return response.text?.trim() || "Analysis failed.";

    } catch (error: any) {
        console.error("Shot Analysis Error:", error);
        throw parseGeminiError(error);
    }
};
