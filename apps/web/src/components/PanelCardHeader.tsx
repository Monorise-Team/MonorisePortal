import { CardHeader, cn } from "@monorise-team/ui";
import type { ComponentProps } from "react";

/** Nagłówek karty z odstępem `p-4`: sięga jej brzegów, więc tytuł stoi równo z treścią, a linia ma pełną szerokość. */
export function PanelCardHeader({ className, ...rest }: ComponentProps<typeof CardHeader>) {
  return <CardHeader className={cn("-mx-4 -mt-4 mb-4", className)} {...rest} />;
}
