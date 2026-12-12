<script lang="ts">
  import '@fontsource-variable/onest/wght.css';
  import '@fontsource/jetbrains-mono/latin-400.css';
  import '../app.css';
  import mark from '#lib/mark.svg';

  let { children } = $props();
</script>

<svelte:head>
  <title>vidcomp • Video compressor for Discord</title>
  <link rel="icon" href={mark} />
</svelte:head>

{@render children()}
