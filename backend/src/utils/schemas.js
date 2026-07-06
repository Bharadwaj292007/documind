const { z } = require('zod');

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1).max(120),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const workspaceCreateSchema = z.object({
  name: z.string().min(1).max(120),
});

const workspaceUpdateSchema = z.object({
  name: z.string().min(1).max(120),
});

const idParamSchema = z.object({
  id: z.string().min(1),
});

const chatSchema = z.object({
  message: z.string().min(1).max(4000),
  documentId: z.string().optional().nullable(),
});

const searchSchema = z.object({
  query: z.string().min(1).max(1000),
  documentId: z.string().optional().nullable(),
});

module.exports = {
  registerSchema,
  loginSchema,
  workspaceCreateSchema,
  workspaceUpdateSchema,
  idParamSchema,
  chatSchema,
  searchSchema,
};
