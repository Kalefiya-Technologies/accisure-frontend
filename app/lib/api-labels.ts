export function labels<Code extends string, Label extends string>(
  pairs: Record<Code, Label>
) {
  const codes = Object.fromEntries(
    Object.entries(pairs).map(([code, label]) => [label, code])
  ) as Record<Label, Code>;
  return {
    label: (code: Code): Label => pairs[code],
    code: (label: Label): Code => codes[label],
  };
}

export type CodeOf<Map> = Map extends { label: (code: infer Code) => unknown }
  ? Code
  : never;
