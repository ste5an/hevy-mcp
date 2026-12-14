import type { z, ZodRawShape } from 'zod';
import type { HevyClient } from '../hevy/client';

export type ToolContext = { client: HevyClient };

export type ToolDefinition<Shape extends ZodRawShape = ZodRawShape> = {
  name: string;
  title: string;
  description: string;
  input: Shape;
  run: (args: z.objectOutputType<Shape, z.ZodTypeAny>, context: ToolContext) => Promise<unknown>;
};

export function defineTool<Shape extends ZodRawShape>(definition: ToolDefinition<Shape>): ToolDefinition<Shape> {
  return definition;
}
