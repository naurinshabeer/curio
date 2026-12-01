import { z } from "zod";

/** POST /api/ask  { question } */
export const AskBody = z
  .object({
    question: z.string().trim().min(3, "Ask a slightly longer question.").max(500, "Keep questions under 500 characters."),
  })
  .strict();
