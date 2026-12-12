<script lang="ts" module>
  import { tv, type VariantProps } from 'tailwind-variants';

  export const buttonVariants = tv({
    base: 'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap select-none control disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-5',
    variants: {
      variant: {
        default:
          'h-12 bg-primary px-6 text-primary-foreground hover:bg-primary/85 motion-reduce:active:opacity-75',
        secondary:
          'min-h-11 min-w-11 border border-foreground/20 px-2 hover:border-foreground hover:bg-muted'
      }
    },
    defaultVariants: { variant: 'default' }
  });
</script>

<script lang="ts">
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
  import { cn } from '#lib/utils.ts';

  type ButtonProps = VariantProps<typeof buttonVariants> &
    ((HTMLButtonAttributes & { href?: never }) | (HTMLAnchorAttributes & { href: string }));

  let { class: className, variant, children, ...props }: ButtonProps = $props();

  const classes = $derived(cn(buttonVariants({ variant }), className));
</script>

{#if props.href !== undefined}
  <a data-slot="button" class={classes} {...props}>{@render children?.()}</a>
{:else}
  <button data-slot="button" class={classes} type="button" {...props}>{@render children?.()}</button
  >
{/if}
