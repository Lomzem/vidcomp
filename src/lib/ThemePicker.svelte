<script lang="ts">
  import { Monitor, Moon, Sun } from '@lucide/svelte';
  import { Radio, RadioGroup } from '@ui-sdk/svelte/radio';
  import { onMount } from 'svelte';

  const modes = [
    { label: 'System', icon: Monitor },
    { label: 'Light', icon: Sun },
    { label: 'Dark', icon: Moon }
  ];
  let theme = $state('system');

  onMount(() => {
    theme = document.documentElement.dataset.theme ?? 'system';
  });

  function changeTheme(value: string | null) {
    if (!value) return;
    theme = value;
    document.documentElement.dataset.theme = value;
    void Promise.resolve()
      .then(() => localStorage.setItem('vidcomp.theme', value))
      .then(undefined, () => undefined);
  }
</script>

<RadioGroup aria-label="Theme" class="flex" value={theme} onValueChange={changeTheme}>
  {#each modes as { label, icon: Icon } (label)}
    <Radio
      value={label.toLowerCase()}
      aria-label={label}
      title={label}
      class="control grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-ink/10 focus-visible:outline-ink data-checked:bg-ink data-checked:text-accent"
    >
      <Icon size={19} />
    </Radio>
  {/each}
</RadioGroup>
