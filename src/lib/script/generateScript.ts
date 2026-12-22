import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { BACKGROUND_TAGS, POSE_TAGS, SCENE_TAGS, type BackgroundTag, type PoseTag, type SceneTag } from '../db/types';

const generatedSceneSchema = z.object({
  order: z.number(),
  narrationText: z.string(),
  poseTag: z.enum(POSE_TAGS),
  backgroundTag: z.enum(BACKGROUND_TAGS),
  sceneTag: z.enum(SCENE_TAGS),
  estimatedDurationSec: z.number(),
});

const generatedScriptSchema = z.object({
  title: z.string(),
  scenes: z.array(generatedSceneSchema),
});

export interface GeneratedScene {
  order: number;
  narrationText: string;
  poseTag: PoseTag;
  backgroundTag: BackgroundTag;
  sceneTag: SceneTag;
  estimatedDurationSec: number;
}

export interface GeneratedScript {
  title: string;
  scenes: GeneratedScene[];
}

export class ScriptGenerationError extends Error {}

export interface AnthropicLike {
  messages: {
    create(params: unknown): Promise<unknown>;
  };
}

const SUBMIT_SCRIPT_TOOL = {
  name: 'submit_script',
  description: 'Submit the generated mythology "what if" video script.',
  input_schema: {
    type: 'object' as const,
    properties: {
      title: { type: 'string' },
      scenes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            order: { type: 'number' },
            narrationText: { type: 'string' },
            poseTag: { type: 'string', enum: POSE_TAGS },
            backgroundTag: { type: 'string', enum: BACKGROUND_TAGS },
            sceneTag: { type: 'string', enum: SCENE_TAGS },
            estimatedDurationSec: { type: 'number' },
          },
          required: ['order', 'narrationText', 'poseTag', 'backgroundTag', 'sceneTag', 'estimatedDurationSec'],
        },
      },
    },
    required: ['title', 'scenes'],
  },
};

function defaultClient(): AnthropicLike {
  return new Anthropic();
}

export async function generateScript(
  ideaText: string,
  mythologicalFigure: string,
  client: AnthropicLike = defaultClient()
): Promise<GeneratedScript> {
  const response = (await client.messages.create({
    model: 'claude-sonnet-5-5',
    max_tokens: 16000,
    tools: [SUBMIT_SCRIPT_TOOL],
    tool_choice: { type: 'tool', name: 'submit_script' },
    messages: [
      {
        role: 'user',
        content: `Write a 10-14 minute "What if you were born as ${mythologicalFigure}" YouTube video script for a Western audience, based on this idea: ${ideaText}. Break it into scenes, each tagged with a pose, background, and scene type.`,
      },
    ],
  })) as { stop_reason?: string; content?: Array<{ type: string; name?: string; input?: unknown }> };

  if (response.stop_reason === 'max_tokens') {
    throw new ScriptGenerationError('Claude response was cut off by max_tokens before the script finished');
  }

  const toolUseBlock = response.content?.find(
    (block) => block.type === 'tool_use' && block.name === 'submit_script'
  );

  if (!toolUseBlock) {
    throw new ScriptGenerationError('Claude response did not contain a submit_script tool_use block');
  }

  const parsed = generatedScriptSchema.safeParse(toolUseBlock.input);
  if (!parsed.success) {
    throw new ScriptGenerationError(`Claude response failed validation: ${parsed.error.message}`);
  }

  return parsed.data;
}
