# Mythology Video Pipeline — MVP (Milestone 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local Next.js app that turns a one-line idea ("Odin losing
his eye for wisdom") into a reviewed, rendered 16:9 long-form mp4 — script →
TTS → stick-figure pose/background assignment → Remotion render — with a
human approval gate after script generation and after voice/pose review.

**Architecture:** Single Next.js (App Router) app running entirely on the
user's own machine. SQLite (better-sqlite3) stores Project/Scene/RenderJob
rows. API routes drive each pipeline step; a tiny in-process job queue runs
Remotion renders sequentially. This plan covers Milestone 1 only: no Shorts
generation, no background music, no YouTube upload — those are later plans
per the design doc's roadmap.

**Tech Stack:** Next.js 15 (App Router, TypeScript), better-sqlite3,
@anthropic-ai/sdk, edge-tts-universal, Remotion (`remotion`,
`@remotion/renderer`, `@remotion/cli`), zod, Vitest. Node.js >= 18.17
(required by edge-tts-universal).

**Spec:** `docs/superpowers/specs/2026-12-21-mythology-video-pipeline-design.md`

## Global Constraints

- Chạy local trên máy của chủ kênh; không deploy VPS ở v1.
- Output long-form là 16:9, 1920x1080.
- Giọng đọc và phụ đề phải khớp timing theo từng từ (word-level).
- TTS mặc định là Edge TTS (free) qua interface `TtsProvider` pluggable;
  không auto-failover sang ElevenLabs ở MVP — lỗi phải báo rõ cho user.
- Không hard-enforce thời lượng 10-14 phút tự động; chỉ hiển thị tổng
  `estimatedDurationSec` cho user tự chỉnh ở bước duyệt script.
- `poseTag` giới hạn đúng 10 giá trị: `idle, pointing, shocked, flying,
  fighting, praying, walking, celebrating, defeated, powerful_glow`.
- `backgroundTag` giới hạn đúng 5 giá trị: `mountain, temple, battlefield,
  sky, underworld`.
- `sceneTag` giới hạn đúng 5 giá trị: `hook, body, climax, twist, outro`.
- Dùng model `claude-sonnet-5-5` cho sinh script (rẻ hơn Opus, theo spec).
- Không tự động upload YouTube ở v1.

## Review Focus

- Claude trả JSON thiếu field hoặc `poseTag`/`backgroundTag`/`sceneTag`
  ngoài enum cho phép → phải bị chặn ở validation, không được lưu vào DB.
- Idea text rỗng/toàn khoảng trắng khi tạo project → API phải trả 400 rõ
  ràng, không gọi Claude với prompt rỗng.
- Edge TTS lỗi giữa chừng khi đang synthesize nhiều scene của 1 project →
  các scene đã thành công phải giữ nguyên, scene lỗi phải được đánh dấu rõ
  ràng cho user biết, dự án không được kẹt ở trạng thái mơ hồ.
- User sửa narrationText của 1 scene thành rỗng rồi bấm approve voice →
  phải bị chặn trước khi tạo audio 0 giây làm hỏng render.
- RenderJob lỗi giữa chừng (thiếu asset SVG cho tag nào đó, Remotion/ffmpeg
  crash) → job phải chuyển sang `failed` kèm lý do, không được treo mãi ở
  `rendering`.

---

## File Structure

```
package.json, tsconfig.json, next.config.js, vitest.config.ts
src/
  app/
    page.tsx                                  - home: project list + new-idea form
    projects/[id]/page.tsx                    - review UI, view depends on project.status
    api/
      projects/route.ts                       - POST create project
      projects/[id]/approve-script/route.ts   - POST approve script -> synthesize TTS
      projects/[id]/scenes/[sceneId]/route.ts - PATCH edit one scene
      projects/[id]/approve-voice/route.ts    - POST approve voice/pose -> enqueue render
      projects/[id]/render-status/route.ts    - GET poll render job
  lib/
    db/
      types.ts        - Project, Scene, RenderJob, WordTimestamp, tag enums
      createDb.ts      - better-sqlite3 connection + schema
      projects.ts      - Project CRUD
      scenes.ts        - Scene CRUD
      renderJobs.ts    - RenderJob CRUD
      index.ts         - shared `db` singleton; every route handler imports from here
    script/
      generateScript.ts - calls Claude, returns validated GeneratedScript
    tts/
      ttsProvider.ts     - TtsProvider interface, WordTimestamp conversion helpers
      edgeTtsProvider.ts - EdgeTtsProvider using edge-tts-universal
      synthesizeProjectScenes.ts - orchestrates TTS for all scenes of a project
    render/
      jobRunner.ts       - in-process sequential queue for RenderJob rows
      renderLongForm.ts  - invokes @remotion/renderer renderMedia
      index.ts            - shared `renderJobRunner` singleton (createJobRunner(db, renderLongForm))
  remotion/
    Root.tsx           - registers LongFormVideo composition
    duration.ts         - pure frame-count math from scenes
    captions.ts          - pure caption-chunk math from WordTimestamp[]
    SceneClip.tsx         - 1 pose + background + pan/zoom + audio + captions
    LongFormVideo.tsx     - sequences SceneClips
remotion/public/
  poses/<tag>.svg       - 10 placeholder pose SVGs
  backgrounds/<tag>.svg - 5 placeholder background SVGs
data/                   - gitignored: app.db, projects/<id>/scenes/*.mp3, projects/<id>/output/*.mp4
```

---

### Task 1: App scaffold + duration formatting util

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.js`, `vitest.config.ts`
- Create: `src/lib/formatDuration.ts`
- Create: `src/app/page.tsx` (placeholder "Mythology Video Pipeline" heading only)
- Test: `src/lib/formatDuration.test.ts`

**Interfaces:**
- Produces: `formatDuration(totalSec: number): string` — returns `"M:SS"`
  (e.g. `125` → `"2:05"`, `59` → `"0:59"`), used later by the script-review
  UI to show the running total next to the 10-14 min target.

- [ ] **Step 1: Scaffold Next.js 15 + TypeScript app at repo root** (App
  Router, `src/` directory), add Vitest with a `node` test environment and
  an `npm test` script.
- [ ] **Step 2: Write the failing test**

```typescript
import { describe, it, expect } from 'vitest';
import { formatDuration } from './formatDuration';

describe('formatDuration', () => {
  it('formats under a minute', () => expect(formatDuration(59)).toBe('0:59'));
  it('pads seconds under 10', () => expect(formatDuration(125)).toBe('2:05'));
  it('formats exactly on a minute', () => expect(formatDuration(600)).toBe('10:00'));
});
```

- [ ] **Step 3: Run test to verify it fails** — `npx vitest run src/lib/formatDuration.test.ts` — Expected: FAIL, `formatDuration` not defined.
- [ ] **Step 4: Implement `formatDuration(totalSec: number): string` in `src/lib/formatDuration.ts`.**
- [ ] **Step 5: Run test to verify it passes** — same command — Expected: PASS (3 tests).
- [ ] **Step 6: Commit.**

```bash
git add package.json tsconfig.json next.config.js vitest.config.ts src/
git commit -m "scaffold Next.js app with Vitest and duration util"
```

---

### Task 2: SQLite schema and CRUD layer

**Files:**
- Create: `src/lib/db/types.ts`, `src/lib/db/createDb.ts`, `src/lib/db/projects.ts`, `src/lib/db/scenes.ts`, `src/lib/db/renderJobs.ts`
- Test: `src/lib/db/projects.test.ts`, `src/lib/db/scenes.test.ts`, `src/lib/db/renderJobs.test.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces (used by every later task):

```typescript
// types.ts
export type ProjectStatus = 'draft' | 'script_review' | 'voice_review' | 'rendering' | 'done';
export type SceneTag = 'hook' | 'body' | 'climax' | 'twist' | 'outro';
export type PoseTag = 'idle' | 'pointing' | 'shocked' | 'flying' | 'fighting'
  | 'praying' | 'walking' | 'celebrating' | 'defeated' | 'powerful_glow';
export type BackgroundTag = 'mountain' | 'temple' | 'battlefield' | 'sky' | 'underworld';
export type RenderJobType = 'long_form' | 'short';
export type RenderJobStatus = 'queued' | 'rendering' | 'done' | 'failed';

export interface WordTimestamp { text: string; startSec: number; endSec: number; }

export interface Project { id: number; title: string; mythologicalFigure: string; status: ProjectStatus; createdAt: string; }
export interface Scene {
  id: number; projectId: number; order: number; narrationText: string;
  poseTag: PoseTag; backgroundTag: BackgroundTag; sceneTag: SceneTag;
  estimatedDurationSec: number; audioFilePath: string | null;
  wordTimestamps: WordTimestamp[] | null; approved: boolean;
}
export interface RenderJob {
  id: number; projectId: number; type: RenderJobType; status: RenderJobStatus;
  outputFilePath: string | null; failureReason: string | null; createdAt: string;
}

// createDb.ts
export function createDb(path: string): Database.Database; // ':memory:' in tests

// index.ts — singleton every route handler (Tasks 4, 6, 7, 10) imports as `{ db }`
export const db: Database.Database; // createDb(process.env.DB_PATH ?? 'data/app.db')

// projects.ts
export function insertProject(db, data: Pick<Project, 'title' | 'mythologicalFigure'>): Project;
export function getProject(db, id: number): Project | undefined;
export function updateProjectStatus(db, id: number, status: ProjectStatus): void;

// scenes.ts
export function insertScenes(db, projectId: number, scenes: Omit<Scene, 'id' | 'projectId' | 'audioFilePath' | 'wordTimestamps' | 'approved'>[]): Scene[];
export function getScenesByProject(db, projectId: number): Scene[];
export function updateScene(db, id: number, patch: Partial<Pick<Scene, 'narrationText' | 'poseTag' | 'backgroundTag' | 'sceneTag' | 'approved' | 'audioFilePath' | 'wordTimestamps'>>): Scene;

// renderJobs.ts
export function insertRenderJob(db, projectId: number, type: RenderJobType): RenderJob;
export function updateRenderJobStatus(db, id: number, status: RenderJobStatus, extra?: { outputFilePath?: string; failureReason?: string }): void;
export function getRenderJob(db, id: number): RenderJob | undefined;
```

- [ ] **Step 1: Write failing tests for `projects.ts`** — `insertProject` returns a row with `status: 'draft'` and an auto id; `getProject` round-trips it; `updateProjectStatus` changes `status`.
- [ ] **Step 2: Run to verify failure** — `npx vitest run src/lib/db/projects.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement `createDb` (schema: `projects`, `scenes`, `render_jobs` tables, `CREATE TABLE IF NOT EXISTS`) and `projects.ts`.** Each test file calls `createDb(':memory:')` in a `beforeEach`.
- [ ] **Step 4: Run to verify pass.**
- [ ] **Step 5: Write failing tests for `scenes.ts`** — `insertScenes` inserts an ordered batch and returns them with ids and `approved: false`; `updateScene` can set `wordTimestamps` to an array and `getScenesByProject` returns it correctly deserialized (not as a JSON string).
- [ ] **Step 6: Run to verify failure.**
- [ ] **Step 7: Implement `scenes.ts`** (store `wordTimestamps` as a JSON text column, serialize on write, parse on read).
- [ ] **Step 8: Run to verify pass.**
- [ ] **Step 9: Write failing tests for `renderJobs.ts`** — `insertRenderJob` starts `status: 'queued'`; `updateRenderJobStatus(id, 'failed', { failureReason: 'x' })` persists the reason; `updateRenderJobStatus(id, 'done', { outputFilePath: 'y' })` persists the path.
- [ ] **Step 10: Run to verify failure.**
- [ ] **Step 11: Implement `renderJobs.ts`.**
- [ ] **Step 12: Run to verify pass.**
- [ ] **Step 13: Implement `src/lib/db/index.ts`** exporting the `db` singleton (`createDb(process.env.DB_PATH ?? 'data/app.db')`), creating the `data/` directory first if missing. Every route handler from Task 4 onward imports `{ db }` from here instead of calling `createDb` itself; tests keep constructing their own `createDb(':memory:')` instance and passing it explicitly to the CRUD functions.
- [ ] **Step 14: Commit.**

```bash
git add src/lib/db/
git commit -m "add SQLite schema and CRUD layer for projects, scenes, render jobs"
```

---

### Task 3: Script generation via Claude

**Files:**
- Create: `src/lib/script/generateScript.ts`
- Test: `src/lib/script/generateScript.test.ts`

**Interfaces:**
- Consumes: `PoseTag`, `BackgroundTag`, `SceneTag` from `src/lib/db/types.ts` (Task 2) for enum validation.
- Produces:

```typescript
export interface GeneratedScene {
  order: number; narrationText: string; poseTag: PoseTag;
  backgroundTag: BackgroundTag; sceneTag: SceneTag; estimatedDurationSec: number;
}
export interface GeneratedScript { title: string; scenes: GeneratedScene[]; }
export class ScriptGenerationError extends Error {}

export interface AnthropicLike { messages: { create(params: any): Promise<any> } }

export async function generateScript(
  ideaText: string,
  mythologicalFigure: string,
  client?: AnthropicLike // defaults to a real Anthropic client, model 'claude-sonnet-5-5'
): Promise<GeneratedScript>;
```

- [ ] **Step 1: Write failing test — valid response parses correctly.** Build a fake `client` whose `messages.create` resolves to an Anthropic tool-use response containing one `tool_use` content block named `submit_script` with a well-formed `GeneratedScript`-shaped `input` (title + 3 scenes covering valid enum values). Assert `generateScript('idea', 'Odin', fakeClient)` resolves to that exact object.
- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement `generateScript`.** Call `client.messages.create` with `model: 'claude-sonnet-5-5'`, a single tool named `submit_script` whose JSON schema mirrors `GeneratedScript` (enums for `poseTag`/`backgroundTag`/`sceneTag` restricted to the Global Constraints lists), and `tool_choice: { type: 'tool', name: 'submit_script' }` so Claude is forced to return structured output. Extract the `tool_use` block's `input`, validate it with a zod schema matching `GeneratedScript` (enum-checked), and return it. The prompt wording itself (how the idea/mythological figure are phrased for the model) is left to you.
- [ ] **Step 4: Run to verify it passes.**
- [ ] **Step 5: Write failing test — missing tool_use block throws.** Fake client resolves with no `tool_use` content block; assert `generateScript(...)` rejects with `ScriptGenerationError`.
- [ ] **Step 6: Run to verify it fails.**
- [ ] **Step 7: Implement the error path** (throw `ScriptGenerationError` with a message naming what was missing).
- [ ] **Step 8: Run to verify it passes.**
- [ ] **Step 9: Write failing test — invalid enum value throws (Review Focus).** Fake client resolves with a scene whose `poseTag` is `"dancing"` (not in the 10 allowed values); assert `generateScript(...)` rejects with `ScriptGenerationError`, and that no partial `GeneratedScript` is returned.
- [ ] **Step 10: Run to verify it fails.**
- [ ] **Step 11: Implement the zod validation path that rejects out-of-enum values.**
- [ ] **Step 12: Run to verify it passes.**
- [ ] **Step 13: Commit.**

```bash
git add src/lib/script/
git commit -m "add Claude-backed script generation with structured-output validation"
```

---

### Task 4: POST /api/projects — create project from an idea

**Files:**
- Create: `src/app/api/projects/route.ts`
- Test: `src/app/api/projects/route.test.ts`

**Interfaces:**
- Consumes: `generateScript` (Task 3), `insertProject`/`insertScenes` (Task 2).
- Produces: `POST` handler returning `{ project: Project, scenes: Scene[] }` as JSON, status 201; status 400 on bad input.

- [ ] **Step 1: Write failing test — empty idea text returns 400 (Review Focus).** `POST` a `Request` with body `{ ideaText: '   ', mythologicalFigure: 'Odin' }`; assert response status is `400` and `generateScript` is never called (use `vi.mock('@/lib/script/generateScript')` and assert `generateScript` mock has 0 calls).
- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement the 400 path** (trim `ideaText`/`mythologicalFigure`; reject empty before calling `generateScript`).
- [ ] **Step 4: Run to verify it passes.**
- [ ] **Step 5: Write failing test — valid idea creates project and scenes.** Mock `generateScript` to resolve a fixed `GeneratedScript` with 2 scenes; `POST` a valid body; assert response is `201` with `project.status === 'script_review'` and `scenes.length === 2`, and that `insertScenes` was called with the project's id.
- [ ] **Step 6: Run to verify it fails.**
- [ ] **Step 7: Implement the success path**: call `generateScript`, `insertProject` (status starts `'draft'`), `insertScenes`, then `updateProjectStatus(id, 'script_review')`, return the updated project + scenes.
- [ ] **Step 8: Run to verify it passes.**
- [ ] **Step 9: Commit.**

```bash
git add src/app/api/projects/route.ts src/app/api/projects/route.test.ts
git commit -m "add POST /api/projects to create a project from an idea"
```

---

### Task 5: Edge TTS provider

**Files:**
- Create: `src/lib/tts/ttsProvider.ts`, `src/lib/tts/edgeTtsProvider.ts`
- Test: `src/lib/tts/edgeTtsProvider.test.ts`

**Interfaces:**
- Produces (used by Task 6):

```typescript
export interface TtsSynthesisResult { audioBuffer: Buffer; wordTimestamps: WordTimestamp[]; }
export interface TtsProvider { synthesize(text: string): Promise<TtsSynthesisResult>; }

export class EdgeTtsProvider implements TtsProvider {
  constructor(voice?: string); // defaults to 'en-US-ChristopherNeural'
  synthesize(text: string): Promise<TtsSynthesisResult>;
}
```

- [ ] **Step 1: Write failing test — converts edge-tts-universal's 100-nanosecond ticks to seconds.** Mock the `EdgeTTS` class from `edge-tts-universal` (`vi.mock('edge-tts-universal', ...)`) so `synthesize()` resolves `{ audio: <Blob with known bytes>, subtitle: [{ type: 'WordBoundary', text: 'Hello', offset: 1_250_000, duration: 2_500_000 }] }` (offset/duration are 100ns ticks). Assert `EdgeTtsProvider.synthesize('Hello')` resolves `wordTimestamps` equal to `[{ text: 'Hello', startSec: 0.125, endSec: 0.375 }]`, and `audioBuffer` is a `Buffer` with the same bytes as the mocked audio.
- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement `EdgeTtsProvider`** using `new EdgeTTS(text, voice).synthesize()`, filtering `result.subtitle` to `type === 'WordBoundary'` entries and mapping `offset`/`duration` (divide by `1e7`) to `startSec`/`endSec`; convert `result.audio` (Blob) to a `Buffer` via `arrayBuffer()`.
- [ ] **Step 4: Run to verify it passes.**
- [ ] **Step 5: Commit.**

```bash
git add src/lib/tts/
git commit -m "add Edge TTS provider with word-timestamp conversion"
```

---

### Task 6: Script approval triggers TTS synthesis

**Files:**
- Create: `src/lib/tts/synthesizeProjectScenes.ts`, `src/app/api/projects/[id]/approve-script/route.ts`
- Test: `src/lib/tts/synthesizeProjectScenes.test.ts`, `src/app/api/projects/[id]/approve-script/route.test.ts`

**Interfaces:**
- Consumes: `TtsProvider` (Task 5), `updateScene`/`getScenesByProject`/`updateProjectStatus` (Task 2).
- Produces:

```typescript
export interface SceneSynthesisOutcome { sceneId: number; ok: boolean; failureReason?: string; }
export async function synthesizeProjectScenes(
  db, provider: TtsProvider, projectId: number, projectDir: string
): Promise<SceneSynthesisOutcome[]>;
```

- [ ] **Step 1: Write failing test — per-scene failure does not block the others (Review Focus).** 3 scenes in DB; fake `TtsProvider.synthesize` rejects for scene 2 only. Assert the returned outcomes mark scenes 1 and 3 `ok: true` with `audioFilePath`/`wordTimestamps` persisted via `updateScene`, scene 2 `ok: false` with a `failureReason`, and no scene is left partially written (scene 2's `audioFilePath` stays `null`).
- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement `synthesizeProjectScenes`**: loop scenes in order, write each successful result's mp3 to `<projectDir>/scenes/<sceneId>.mp3` and call `updateScene` with `audioFilePath`/`wordTimestamps`; catch per-scene errors into the outcome array instead of throwing.
- [ ] **Step 4: Run to verify it passes.**
- [ ] **Step 5: Write failing test — narration text empty is rejected before synthesis (Review Focus).** A scene has `narrationText: ''`; assert its outcome is `ok: false` with a `failureReason` mentioning empty text, and `provider.synthesize` is never called for that scene.
- [ ] **Step 6: Run to verify it fails.**
- [ ] **Step 7: Implement the empty-text guard** (skip calling the provider, record the failure outcome).
- [ ] **Step 8: Run to verify it passes.**
- [ ] **Step 9: Write failing test for the route — any scene failure leaves project in `script_review`, all-success moves it to `voice_review`.** Two sub-cases via mocked `synthesizeProjectScenes`.
- [ ] **Step 10: Run to verify it fails.**
- [ ] **Step 11: Implement the route**: `POST` calls `synthesizeProjectScenes`, sets `updateProjectStatus(id, 'voice_review')` only if every outcome is `ok`, otherwise leaves status at `'script_review'` and returns the outcomes (including failures) with status `207`.
- [ ] **Step 12: Run to verify it passes.**
- [ ] **Step 13: Commit.**

```bash
git add src/lib/tts/synthesizeProjectScenes.ts src/app/api/projects/[id]/approve-script/
git commit -m "add script-approval endpoint that synthesizes per-scene TTS"
```

---

### Task 7: Scene editing

**Files:**
- Create: `src/app/api/projects/[id]/scenes/[sceneId]/route.ts`
- Test: `src/app/api/projects/[id]/scenes/[sceneId]/route.test.ts`

**Interfaces:**
- Consumes: `updateScene` (Task 2).
- Produces: `PATCH` handler returning the updated `Scene`.

- [ ] **Step 1: Write failing test — PATCH rejects an out-of-enum `poseTag`.** Body `{ poseTag: 'dancing' }`; assert `400` and `updateScene` not called.
- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement the enum validation** (reuse the `PoseTag`/`BackgroundTag`/`SceneTag` literal lists from `src/lib/db/types.ts`) before calling `updateScene`.
- [ ] **Step 4: Run to verify it passes.**
- [ ] **Step 5: Write failing test — PATCH rejects narration text blanked to empty (Review Focus).** Body `{ narrationText: '   ' }`; assert `400`.
- [ ] **Step 6: Run to verify it fails.**
- [ ] **Step 7: Implement the guard**, otherwise call `updateScene` with the trimmed patch and return it with `200`.
- [ ] **Step 8: Run to verify it passes.**
- [ ] **Step 9: Commit.**

```bash
git add src/app/api/projects/[id]/scenes/
git commit -m "add scene editing endpoint"
```

---

### Task 8: Placeholder pose and background SVG assets

**Files:**
- Create: `remotion/public/poses/idle.svg` ... `powerful_glow.svg` (10 files)
- Create: `remotion/public/backgrounds/mountain.svg` ... `underworld.svg` (5 files)

**Interfaces:**
- Produces: one `1080x1080` SVG per `PoseTag` value, one `1920x1080` SVG per `BackgroundTag` value, filenames exactly matching the tag strings (`idle.svg`, `powerful_glow.svg`, etc.) — this is the exact lookup Task 9's `SceneClip` relies on.

- [ ] **Step 1: Create the 10 pose SVGs.** Each is a simple stick figure (circle head + line limbs, `viewBox="0 0 1080 1080"`) with a distinct limb arrangement per pose so they're visually distinguishable placeholders (e.g. `flying` has arms angled up and legs trailing; `defeated` has the figure lying on its side). These are explicitly placeholder art — final character design is left to the builder per the spec.
- [ ] **Step 2: Create the 5 background SVGs.** Each is a flat-color rectangle (`viewBox="0 0 1920 1080"`) with 1-2 simple shapes hinting at the setting (e.g. `mountain`: a triangle silhouette; `underworld`: a dark gradient).
- [ ] **Step 3: Verify all 15 files open correctly** by running `npx vitest run` (no test references these yet, this step is just `file <path>` on each to confirm well-formed SVG/XML — no corrupt files).
- [ ] **Step 4: Commit.**

```bash
git add remotion/public/
git commit -m "add placeholder pose and background SVG assets"
```

---

### Task 9: Remotion composition — duration, captions, SceneClip, LongFormVideo

**Files:**
- Create: `src/remotion/duration.ts`, `src/remotion/captions.ts`, `src/remotion/SceneClip.tsx`, `src/remotion/LongFormVideo.tsx`, `src/remotion/Root.tsx`
- Test: `src/remotion/duration.test.ts`, `src/remotion/captions.test.ts`

**Interfaces:**
- Consumes: `Scene`, `WordTimestamp` (Task 2).
- Produces:

```typescript
export const FPS = 30;
export function sceneDurationInFrames(scene: Pick<Scene, 'estimatedDurationSec'>, fps?: number): number;
export function compositionDurationInFrames(scenes: Pick<Scene, 'estimatedDurationSec'>[], fps?: number): number;

export interface CaptionChunk { text: string; startSec: number; endSec: number; }
export function buildCaptionChunks(wordTimestamps: WordTimestamp[], wordsPerChunk?: number): CaptionChunk[]; // default wordsPerChunk = 4
export function captionTextAt(chunks: CaptionChunk[], timeSec: number): string; // '' if none active

// LongFormVideo composition's inputProps shape, used by Task 10's renderLongForm:
export interface LongFormVideoProps { scenes: Scene[]; }
```

- [ ] **Step 1: Write failing tests for `duration.ts`.** `sceneDurationInFrames({ estimatedDurationSec: 5 })` returns `150` at default `fps=30`; `compositionDurationInFrames` sums 3 scenes of `4, 5, 6` seconds to `450` frames.
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement `duration.ts`** (`Math.round(sec * fps)` per scene, summed for the composition).
- [ ] **Step 4: Run to verify pass.**
- [ ] **Step 5: Write failing tests for `captions.ts`.** `buildCaptionChunks` on 6 words with `wordsPerChunk=4` returns 2 chunks (4 words, then 2), each chunk's `startSec`/`endSec` spanning its first/last word; `captionTextAt(chunks, t)` returns the chunk whose `[startSec, endSec)` contains `t`, and `''` for a `t` before the first chunk or after the last.
- [ ] **Step 6: Run to verify failure.**
- [ ] **Step 7: Implement `captions.ts`.**
- [ ] **Step 8: Run to verify pass.**
- [ ] **Step 9: Implement `SceneClip.tsx`** (Remotion component, no automated test — visual, verified in Task 12). Props `{ scene: Scene }`. Loads `staticFile(\`poses/${scene.poseTag}.svg\`)` and `staticFile(\`backgrounds/${scene.backgroundTag}.svg\`)`; applies a Ken Burns pan/zoom via `interpolate(frame, [0, durationInFrames], [1, 1.08])` scale on the pose layer; renders `<Audio src={staticFile or absolute path to the scene's mp3)} />`; renders burned-in caption text from `captionTextAt(buildCaptionChunks(scene.wordTimestamps ?? []), frame / fps)` positioned at the bottom third.
- [ ] **Step 10: Implement `LongFormVideo.tsx`** — a `<Series>` of `<Series.Sequence>`, one per scene, each `durationInFrames = sceneDurationInFrames(scene)`, rendering `<SceneClip scene={scene} />`.
- [ ] **Step 11: Implement `Root.tsx`** registering a `<Composition id="LongFormVideo" component={LongFormVideo} durationInFrames={...} fps={FPS} width={1920} height={1080} />` (per the 16:9 Global Constraint), with `calculateMetadata` deriving `durationInFrames` from `compositionDurationInFrames(props.scenes)`.
- [ ] **Step 12: Commit.**

```bash
git add src/remotion/
git commit -m "add Remotion composition for long-form video with captions"
```

---

### Task 10: Render job runner, long-form renderer, and voice approval

**Files:**
- Create: `src/lib/render/jobRunner.ts`, `src/lib/render/renderLongForm.ts`, `src/lib/render/index.ts`
- Create: `src/app/api/projects/[id]/approve-voice/route.ts`, `src/app/api/projects/[id]/render-status/route.ts`
- Test: `src/lib/render/jobRunner.test.ts`, `src/app/api/projects/[id]/approve-voice/route.test.ts`

**Interfaces:**
- Consumes: `RenderJob`, `getRenderJob`/`insertRenderJob`/`updateRenderJobStatus`/`updateProjectStatus` (Task 2); `LongFormVideoProps` (Task 9).
- Produces:

```typescript
export type RenderFn = (job: RenderJob) => Promise<string>; // resolves the output file path
export function createJobRunner(db, renderFn: RenderFn): { enqueue(jobId: number): void };

export async function renderLongForm(job: RenderJob): Promise<string>;
// bundles src/remotion/Root.tsx, selects composition 'LongFormVideo' with
// inputProps { scenes: getScenesByProject(db, job.projectId) }, renders to
// data/projects/<job.projectId>/output/long_form.mp4, returns that path.

// index.ts — the singleton every route in this task and Task 11's UI calls into:
export const renderJobRunner: ReturnType<typeof createJobRunner>; // createJobRunner(db, renderLongForm)
```

- [ ] **Step 1: Write failing test — jobs process sequentially and update status.** Enqueue 2 jobs with a fake `renderFn` that resolves after a tick, recording call order in an array. Assert both jobs end `status: 'done'` with the fake's returned `outputFilePath`, and the fake's second call didn't start before the first resolved (assert the recorded order array, not timing).
- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement `createJobRunner`**: an internal array-based queue; `enqueue(jobId)` sets the job to `status: 'rendering'` via `updateRenderJobStatus` and pushes it; a loop (started lazily on first `enqueue`, continuing while the queue is non-empty) awaits `renderFn(job)` for the head job, then calls `updateRenderJobStatus(jobId, 'done', { outputFilePath })` before moving to the next.
- [ ] **Step 4: Run to verify it passes.**
- [ ] **Step 5: Write failing test — a failing job is marked `failed` with a reason and does not stop the queue (Review Focus).** Fake `renderFn` rejects for job 1 with `Error('missing asset: x')`, resolves for job 2. Assert job 1 ends `status: 'failed'`, `failureReason` containing `'missing asset: x'`, and job 2 still ends `status: 'done'`.
- [ ] **Step 6: Run to verify it fails.**
- [ ] **Step 7: Implement the catch path** around each `renderFn` call.
- [ ] **Step 8: Run to verify it passes.**
- [ ] **Step 9: Implement `renderLongForm`** using `@remotion/renderer`'s `bundle` + `selectComposition` + `renderMedia`, per the signature above (no test — exercised for real in Task 12).
- [ ] **Step 10: Implement `src/lib/render/index.ts`** exporting the `renderJobRunner` singleton (`createJobRunner(db, renderLongForm)`, `db` imported from `src/lib/db/index.ts`).
- [ ] **Step 11: Write failing test — approve-voice rejects if any scene has `approved: false` or an empty `audioFilePath`.** Project with 2 scenes, one unapproved; assert `400`, no `RenderJob` inserted, `renderJobRunner.enqueue` not called (mock `@/lib/render`'s `renderJobRunner`).
- [ ] **Step 12: Run to verify it fails.**
- [ ] **Step 13: Implement the guard, then on success:** `insertRenderJob(db, projectId, 'long_form')`, `updateProjectStatus(id, 'rendering')`, `renderJobRunner.enqueue(renderJob.id)`, return `{ renderJob }` with `201`.
- [ ] **Step 14: Run to verify it passes.**
- [ ] **Step 15: Implement `GET render-status`** returning `{ renderJob }` via `getRenderJob`, `404` if the project has none yet.
- [ ] **Step 16: Commit.**

```bash
git add src/lib/render/ src/app/api/projects/[id]/approve-voice/ src/app/api/projects/[id]/render-status/
git commit -m "add render job runner, long-form renderer, and voice-approval endpoint"
```

---

### Task 11: Review UI

**Files:**
- Create: `src/app/page.tsx` (replace Task 1's placeholder), `src/app/projects/[id]/page.tsx`

**Interfaces:**
- Consumes: all API routes from Tasks 4, 6, 7, 10.

- [ ] **Step 1: Implement the home page** — a form (idea text, mythological figure) posting to `POST /api/projects`, redirecting to `/projects/<id>` on success; below it, a list of existing projects with their `status`.
- [ ] **Step 2: Implement the project page's `script_review` view** — editable list of scenes (`narrationText`, `poseTag`/`backgroundTag`/`sceneTag` as `<select>`s) each saved via `PATCH`, a running total via `formatDuration(compositionDurationInFrames(scenes) / FPS)` next to the 10-14 min target, and an "Approve script" button calling `POST approve-script`.
- [ ] **Step 3: Implement the `voice_review` view** — one row per scene with an `<audio>` player for its `audioFilePath`, the same pose/background/scene-tag selects as step 2, a per-scene "approved" checkbox wired to `PATCH`, and an "Approve & render" button calling `POST approve-voice`.
- [ ] **Step 4: Implement the `rendering`/`done` view** — polls `GET render-status` every few seconds while `rendering`, then shows a download link to the output mp4 once `done`, or the `failureReason` if `failed`.
- [ ] **Step 5: Manually verify in the browser**: run `npm run dev`, create a project with a real idea, walk every status transition through to a downloaded mp4. Fix anything broken.
- [ ] **Step 6: Commit.**

```bash
git add src/app/page.tsx src/app/projects/
git commit -m "add review UI for script, voice, and render steps"
```

---

### Task 12: End-to-end verification

**Files:** none (manual verification only)

- [ ] **Step 1: Run `npx vitest run`** — Expected: all tests from Tasks 1-10 pass.
- [ ] **Step 2: Start the app (`npm run dev`) and produce one real video**: submit a real idea (e.g. "Odin losing his eye for wisdom"), approve the generated script as-is, approve voice/pose as-is, wait for render, and confirm the downloaded mp4 plays, is 16:9, has audible narration, burned-in captions roughly matching the audio, and a total length inside or near the 10-14 minute band.
- [ ] **Step 3: Note in the PR/commit message any gap found** (e.g. a pose/background mapping that looks wrong, captions drifting out of sync) as follow-up items — do not silently fix pipeline design issues here; file them for a follow-up task.
- [ ] **Step 4: Commit** any fixes made during verification with a message describing what was broken and fixed.
