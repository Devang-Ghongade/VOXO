import { z } from "zod";

export const searchUsersSchema = z.object({
  q: z.string().trim().min(2, "Search must be at least 2 characters").max(80, "Search must be 80 characters or fewer")
}).strict();
