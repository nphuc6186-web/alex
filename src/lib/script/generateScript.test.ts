import { describe, expect, it } from 'vitest';
import { generateScript, ScriptGenerationError, type AnthropicLike, type GeneratedScript } from './generateScript';

function fakeClient(response: unknown): AnthropicLike {
  return {
    messages: {
      create: async () => response,
    },
  };
}

describe('generateScript', () => {
  it('parses a valid tool_use response into a GeneratedScript', async () => {
    const script: GeneratedScript = {
      title: 'Odin and the Well of Wisdom',
      scenes: [
        {
          order: 0,
          narrationText: 'You wake up as Odin, god of wisdom.',
          poseTag: 'idle',
          backgroundTag: 'mountain',
          sceneTag: 'hook',
          estimatedDurationSec: 8,
        },
        {
          order: 1,
          narrationText: 'A voice calls you to the well of wisdom.',
          poseTag: 'walking',
          backgroundTag: 'temple',
          sceneTag: 'body',
          estimatedDurationSec: 10,
        },
        {
          order: 2,
          narrationText: 'You trade your eye for infinite knowledge.',
          poseTag: 'shocked',
          backgroundTag: 'underworld',
          sceneTag: 'climax',
          estimatedDurationSec: 12,
        },
      ],
    };

    const client = fakeClient({
      content: [{ type: 'tool_use', name: 'submit_script', input: script }],
    });

    const result = await generateScript('Odin losing his eye for wisdom', 'Odin', client);

    expect(result).toEqual(script);
  });

  it('throws ScriptGenerationError when no tool_use block is present', async () => {
    const client = fakeClient({ content: [{ type: 'text', text: 'no tool use here' }] });

    await expect(generateScript('idea', 'Odin', client)).rejects.toThrow(ScriptGenerationError);
  });

  it('throws ScriptGenerationError when a scene has an out-of-enum poseTag', async () => {
    const client = fakeClient({
      content: [
        {
          type: 'tool_use',
          name: 'submit_script',
          input: {
            title: 'Bad Script',
            scenes: [
              {
                order: 0,
                narrationText: 'Dancing god.',
                poseTag: 'dancing',
                backgroundTag: 'mountain',
                sceneTag: 'hook',
                estimatedDurationSec: 5,
              },
            ],
          },
        },
      ],
    });

    await expect(generateScript('idea', 'Odin', client)).rejects.toThrow(ScriptGenerationError);
  });

  it('throws ScriptGenerationError when the response was cut off by max_tokens', async () => {
    const client = fakeClient({
      stop_reason: 'max_tokens',
      content: [{ type: 'tool_use', name: 'submit_script', input: { title: 'x', scenes: [] } }],
    });

    await expect(generateScript('idea', 'Odin', client)).rejects.toThrow(/max_tokens/i);
  });
});
