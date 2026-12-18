import { Hammer, Ruler, Layers3, Wrench, PanelsTopLeft } from 'lucide-react';

/** Decorative category cue; adjacent text always carries the meaning. */
export function WorkMark({ index = 0 }: { index?: number }) {
  const Icon = [Hammer, Ruler, Layers3, Wrench, PanelsTopLeft][index % 5];
  return (
    <span className={`work-mark work-mark--${index % 3}`} aria-hidden="true">
      <Icon size={26} strokeWidth={1.7} />
    </span>
  );
}
