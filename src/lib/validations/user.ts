import { z } from 'zod'

export const createUserSchema = z.object({
  clerkId: z.string().min(1),
  email: z.email(),
  balance: z.number().nonnegative().default(10000),
})

export const updateBalanceSchema = z.object({
  userId: z.string().min(1),
  amount: z.number(),
})

export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateBalanceInput = z.infer<typeof updateBalanceSchema>
