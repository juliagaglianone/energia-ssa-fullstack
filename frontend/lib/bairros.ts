/**
 * Resolve o código de bairro vindo da URL (?bairro=...&comparar=...).
 * Valores ausentes, repetidos ou fora da lista de bairros válidos caem no padrão.
 */
export function resolveBairroParam(
  value: string | string[] | undefined,
  validCodes: ReadonlySet<string>,
  fallback: string
): string {
  const code = Array.isArray(value) ? value[0] : value;
  return code !== undefined && validCodes.has(code) ? code : fallback;
}
