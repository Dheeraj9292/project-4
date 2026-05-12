import { GoogleGenAI, Type } from "@google/genai";
import { CalendarEvent } from "./eventService";
import { format } from "date-fns";

const getApiKey = () => {
    try {
        return process.env.GEMINI_API_KEY || "AIza_DUMMY_KEY_FOR_LOCAL_RUN";
    } catch (e) {
        return "AIza_DUMMY_KEY_FOR_LOCAL_RUN";
    }
};

const ai = new GoogleGenAI({ apiKey: getApiKey() });

export interface OptimizationResult {
  optimizedEvents: Array<{
    id: string;
    newStartTime: string;
    newEndTime: string;
    justification: string;
  }>;
  suggestions: string[];
}

export const optimizeSchedule = async (events: CalendarEvent[], userPreferences: any): Promise<OptimizationResult> => {
  const prompt = `
    I have a list of calendar events for a user. Please optimize the schedule to improve productivity.
    
    User Preferences:
    Working hours: ${userPreferences.workingHours.start} to ${userPreferences.workingHours.end}
    
    Current Events:
    ${events.map(e => `- ${e.title} (${e.priority} priority, ${e.duration} mins): ${format(e.startTime, 'yyyy-MM-dd HH:mm')} to ${format(e.endTime, 'yyyy-MM-dd HH:mm')}`).join('\n')}
    
    Tasks:
    1. Resolve overlaps by prioritizing high-importance tasks.
    2. Suggest the best time slots for study/work.
    3. Fill free time efficiently with lower-priority tasks if possible.
    4. Provide productivity tips.

    Your response must be in JSON format.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            optimizedEvents: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  newStartTime: { type: Type.STRING, description: "ISO 8601 string" },
                  newEndTime: { type: Type.STRING, description: "ISO 8601 string" },
                  justification: { type: Type.STRING }
                },
                required: ["id", "newStartTime", "newEndTime"]
              }
            },
            suggestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["optimizedEvents", "suggestions"]
        }
      }
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("AI Optimization failed:", error);
    throw error;
  }
};

export const getDailyTips = async (events: CalendarEvent[]): Promise<string[]> => {
    const prompt = `Based on these events, give me 3 short productivity tips for today: \n ${events.map(e => e.title).join(', ')}`;
    try {
        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: prompt,
            config: {
                systemInstruction: "You are a productivity coach. Provide short, actionable tips.",
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                }
            }
        });
        return JSON.parse(response.text || '[]');
    } catch (error) {
        return ["Focus on your high priority tasks first.", "Take short breaks every hour.", "Stay hydrated!"];
    }
}
