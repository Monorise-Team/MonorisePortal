import { productNames, productSlugs, type ProductSlug } from "@monorise-team/ui";

/** Czy klucz produktu z Core to produkt Monorise (z nazwą i ikoną w `@monorise-team/ui`). */
export const isProductSlug = (key: string): key is ProductSlug => (productSlugs as readonly string[]).includes(key);

/** Nazwa aplikacji dla klucza produktu (nieznany klucz bez zmian). */
export const productLabel = (key: string): string => (isProductSlug(key) ? productNames[key] : key);
