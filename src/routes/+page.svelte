<script lang="ts">
  import {
    Check,
    Download,
    FileVideo,
    LoaderCircle,
    Minimize2,
    FilePlus2,
    Upload,
    X
  } from '@lucide/svelte';
  import { Radio, RadioGroup } from '@ui-sdk/svelte/radio';
  import { onDestroy } from 'svelte';
  import Button, { buttonVariants } from '#lib/components/ui/button/button.svelte';
  import { compress, targets } from '#lib/compression/index.ts';
  import ThemePicker from '#lib/ThemePicker.svelte';
  import mark from '#lib/mark.svg';
  import tape from '#lib/tape.svg';

  type Clip =
    | { phase: 'empty' }
    | { phase: 'ready'; file: File; error?: string }
    | { phase: 'compressing'; file: File; controller: AbortController; progress: number }
    | { phase: 'complete'; file: File; result: File };

  let clip = $state<Clip>({ phase: 'empty' });
  let target = $state<(typeof targets)[number]>(targets[0]);
  let picker: HTMLInputElement;
  let dragging = $state(false);
  let preview = $state('');
  let previewFailed = $state(false);
  const video = $derived(
    clip.phase === 'empty' ? null : clip.phase === 'complete' ? clip.result : clip.file
  );

  $effect(() => {
    if (!video) return;
    const url = URL.createObjectURL(video);
    preview = url;
    previewFailed = false;
    return () => URL.revokeObjectURL(url);
  });

  function cancel() {
    if (clip.phase !== 'compressing') return;
    clip.controller.abort();
    clip = { phase: 'ready', file: clip.file };
  }
  onDestroy(cancel);

  function changeSize(value: string | null) {
    const next = targets.find((t) => String(t) === value);
    if (!next || next === target || clip.phase === 'empty') return;
    target = next;
    void start(clip.file);
  }

  function drag(event: DragEvent) {
    event.preventDefault();
    dragging = event.dataTransfer?.types.includes('Files') ?? false;
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    dragging = false;
    void start(event.dataTransfer?.files[0]);
  }

  async function start(file?: File) {
    if (!file) return;
    cancel();
    const controller = new AbortController();
    clip = { phase: 'compressing', file, controller, progress: 0 };
    const result = await compress(file, target, controller.signal, (fraction) => {
      if (clip.phase === 'compressing' && clip.controller === controller) {
        clip.progress = Math.floor(fraction * 100);
      }
    });
    if (controller.signal.aborted) return;
    clip = result.ok
      ? { phase: 'complete', file, result: result.file }
      : { phase: 'ready', file, error: result.message };
  }

  function size(bytes: number) {
    return bytes < 1_000_000
      ? Math.ceil(bytes / 1000) + ' KB'
      : (bytes / 1_000_000).toFixed(2) + ' MB';
  }
</script>

<svelte:window
  ondragover={drag}
  ondragleave={(event) => {
    if (!event.relatedTarget) dragging = false;
  }}
  ondrop={drop}
  onpaste={(event) => start(event.clipboardData?.files[0])}
/>

<main>
  <section
    class="grid min-h-svh place-items-center px-4 py-6 min-[375px]:px-6 sm:px-12 lg:px-20"
    aria-labelledby="brand"
  >
    <div class="wrap grid w-full max-w-7xl min-w-0 justify-items-center">
      <article
        class="w-full max-w-xl min-w-0 overflow-hidden rounded-[20px] border-(length:--edge) border-frame bg-panel shadow-window"
      >
        <header
          class="flex items-center justify-between gap-1 border-b-(length:--edge) border-frame bg-title px-3 py-2 min-[375px]:gap-3 min-[375px]:px-4 min-[375px]:py-3 sm:px-6 sm:py-4"
        >
          <h1
            id="brand"
            class="flex items-center gap-1 text-[1.35rem] font-medium tracking-[-0.035em] min-[375px]:gap-2 min-[375px]:text-[1.75rem]"
          >
            <img alt="" src={mark} width="30" height="30" class="size-6 min-[375px]:size-7" />
            vidcomp
          </h1>
          <div class="stripes hidden grow min-[440px]:block"></div>
          <ThemePicker />
        </header>

        <div class="workspace grid grid-cols-1 gap-4 p-4 sm:gap-6 sm:p-6">
          <input
            hidden
            type="file"
            accept="video/*,.mkv,.mov,.webm,.mp4"
            aria-label="Video file"
            bind:this={picker}
            onchange={() => {
              void start(picker.files?.[0]);
              picker.value = '';
            }}
          />
          {#if clip.phase === 'empty' || dragging}
            <button
              type="button"
              class="drop group grid w-full grid-cols-1 cursor-pointer justify-items-center gap-8 rounded-xl border-(length:--edge) border-dashed border-dash bg-muted px-4 py-12 hover:border-primary focus-visible:border-primary data-dragging:border-primary data-dragging:bg-accent/30 sm:py-16"
              data-dragging={dragging || undefined}
              onclick={() => picker.click()}
            >
              <img
                alt=""
                src={tape}
                width="270"
                height="156"
                class="pointer-events-none max-w-full"
              />
              <span
                class={buttonVariants({
                  class:
                    'w-full group-hover:bg-primary/85 group-active:bg-accent group-active:text-ink sm:w-auto'
                })}
              >
                <Upload />Choose video
              </span>
            </button>
          {:else}
            {@const original = size(clip.file.size)}
            {@const output = clip.phase === 'complete' ? size(clip.result.size) : original}
            {#if preview && !previewFailed}
              <video
                controls
                playsinline
                muted
                aria-label="Video preview"
                src={preview}
                class="aspect-video w-full rounded-lg bg-ink"
                onerror={() => (previewFailed = true)}
              ></video>
            {/if}
            <div class="flex items-center gap-3">
              <FileVideo class="shrink-0" />
              <div class="min-w-0 grow">
                <h2 class="truncate font-medium" title={clip.file.name}>{clip.file.name}</h2>
                <p class="font-mono text-sm text-muted-foreground">
                  {original}
                  {#if original !== output}→ {output}{/if}
                </p>
              </div>
              {#if clip.phase === 'ready'}
                <Button
                  variant="secondary"
                  aria-label="Remove video"
                  onclick={() => (clip = { phase: 'empty' })}><X /></Button
                >
              {:else if clip.phase === 'complete'}
                <Button variant="secondary" aria-label="New video" onclick={() => picker.click()}
                  ><FilePlus2 /></Button
                >
              {/if}
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span id="target" class="font-medium tracking-tight">Target size</span>
              <RadioGroup
                aria-labelledby="target"
                class="flex rounded-lg border border-foreground/25"
                value={String(target)}
                onValueChange={changeSize}
              >
                {#each targets as limit (limit)}
                  <Radio
                    value={String(limit)}
                    class="control flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-sm font-medium hover:bg-muted data-checked:bg-accent data-checked:text-ink min-[700px]:px-4"
                  >
                    {#if target === limit}<Check size={16} strokeWidth={3} />{/if}
                    {limit} MB{limit === targets[0] ? ' · Discord' : ''}
                  </Radio>
                {/each}
              </RadioGroup>
            </div>
            {#if clip.phase === 'ready'}
              {@const file = clip.file}
              {#if clip.error}
                <p class="text-sm font-medium text-destructive" role="alert">{clip.error}</p>
              {/if}
              <Button onclick={() => start(file)}><Minimize2 />Compress video</Button>
            {:else if clip.phase === 'compressing'}
              <div class="flex h-12 items-center gap-3">
                <LoaderCircle
                  class="shrink-0 motion-safe:animate-spin"
                  role="img"
                  aria-label="Compressing"
                />
                <progress
                  aria-label="Compression"
                  class="h-5 min-w-0 grow"
                  max="100"
                  value={clip.progress}
                ></progress>
                <span class="font-mono">{clip.progress}%</span>
                <Button variant="secondary" aria-label="Cancel" onclick={cancel}><X /></Button>
              </div>
            {:else}
              <Button href={preview} download={clip.result.name}><Download />Download MP4</Button>
            {/if}
          {/if}
        </div>
      </article>
    </div>
  </section>
</main>

<style>
  .stripes {
    height: 1px;
    color: var(--color-stripe);
    background: currentColor;
    box-shadow:
      0 -4px,
      0 4px;
  }

  @media (max-height: 680px) {
    section {
      padding-block: 12px;
    }
    header {
      padding-block: 6px;
    }
    .workspace {
      gap: 12px;
      padding: 12px;
    }
    video {
      max-height: max(110px, 100svh - 340px);
    }
    .drop {
      padding-block: 24px;
      gap: 16px;
    }
  }

  @media (min-width: 540px) and (max-height: 540px) {
    section {
      padding-inline: 16px;
    }
    article:has(video) {
      max-width: 880px;
    }
    .workspace:has(video) {
      grid-template-columns: minmax(0, 1fr) minmax(240px, 1fr);
      align-items: center;
    }
    video {
      grid-row: span 4;
      max-height: 100svh;
      align-self: start;
    }
    .drop {
      grid-template-columns: 1fr 1fr;
      align-items: center;
    }
    .drop img {
      max-height: 120px;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .drop img {
      animation: settle 360ms cubic-bezier(0.22, 1, 0.36, 1);
      transition: translate 150ms cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    .drop:is([data-dragging], :focus-visible) img {
      translate: 0 -4px;
    }
    @media (hover: hover) and (pointer: fine) {
      .drop:hover img {
        translate: 0 -4px;
      }
    }
  }
  @keyframes settle {
    from {
      transform: translateY(6px) scale(0.98);
    }
  }
  progress {
    appearance: none;
    overflow: hidden;
    border: var(--edge) solid var(--color-dash);
    border-radius: 5px;
    background: var(--color-muted);
  }

  progress::-webkit-progress-bar {
    background: transparent;
  }

  progress::-webkit-progress-value {
    background: var(--color-primary);
  }

  progress::-moz-progress-bar {
    background: var(--color-primary);
  }
</style>
