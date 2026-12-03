<script lang="ts">
  let { name, size = 20 }: { name: string; size?: number | string } = $props();
  const paths: Record<string, string> = {
    pulse: 'M3 12h4l3-7 4 14 3-7h4',
    rank: 'M4 19h16M7 15v-4m5 4V5m5 10v-7',
    lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
    clock: 'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
    send: 'm22 2-7 20-4-9-9-4 20-7ZM22 2 11 13',
    check: 'm5 12 4 4L19 6',
    close: 'm6 6 12 12M18 6 6 18',
    up: 'm6 11 6-6 6 6m-6-6v14',
    down: 'm6 13 6 6 6-6m-6 6V5',
    trophy: 'M8 21h8m-4-4v4M7 4h10v7a5 5 0 0 1-10 0V4ZM7 6H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4',
    plus: 'M12 5v14M5 12h14',
    search: 'm20 20-4.5-4.5m1.5-4.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z',
    crest: 'M12 2 4.5 5v6c0 5 3.1 8.3 7.5 11 4.4-2.7 7.5-6 7.5-11V5L12 2ZM12 6l1.3 4.7L18 12l-4.7 1.3L12 18l-1.3-4.7L6 12l4.7-1.3L12 6Z',
    spark: 'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z',
    sigil: 'M12 2 14.4 9.6 22 12 14.4 14.4 12 22 9.6 14.4 2 12 9.6 9.6 12 2ZM12 5.5l6.5 6.5-6.5 6.5L5.5 12 12 5.5Zm-6.7.2 2 2m9.4 8.6 2 2m.2-12.6-2 2m-9.4 8.6-2 2',
    hourglass: 'M5 3h14M5 21h14M7 3v3a5 5 0 0 0 5 5 5 5 0 0 0 5-5V3M7 21v-3a5 5 0 0 1 10 0v3m-8-2 3-3 3 3',
    alert: 'M12 8v4m0 4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  };
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={paths[name] ?? paths.pulse} />
</svg>
