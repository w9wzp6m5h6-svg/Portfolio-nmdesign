/**
 * Requêtes Storefront API (version fixée dans src/data/shop.js).
 * Gardées sous la limite de complexité de l'accès sans jeton (1 000).
 */
const CTX = '($country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language)';
const ctx = (vars = '') => `(${['$country: CountryCode', '$language: LanguageCode', vars].filter(Boolean).join(', ')}) @inContext(country: $country, language: $language)`;

const MONEY = 'amount currencyCode';
const IMAGE = 'url altText width height';

export const CARD = `
fragment Card on Product {
  id handle title productType availableForSale
  featuredImage { ${IMAGE} }
  priceRange { minVariantPrice { ${MONEY} } maxVariantPrice { ${MONEY} } }
  compareAtPriceRange { minVariantPrice { ${MONEY} } }
}`;

export const SHOP_INFO = `
query ShopInfo${CTX} {
  shop {
    name
    privacyPolicy { title url }
    refundPolicy { title url }
    termsOfService { title url }
    shippingPolicy { title url }
  }
}`;

export const CATALOG = `
query Catalog${CTX} {
  collections(first: 12) { nodes { handle title products(first: 1) { nodes { id } } } }
  products(first: 48, sortKey: BEST_SELLING) { nodes { ...Card } }
}
${CARD}`;

export const COLLECTION = `
query Collection${ctx('$handle: String!')} {
  collection(handle: $handle) { handle title products(first: 48) { nodes { ...Card } } }
}
${CARD}`;

export const PRODUCT = `
query Product${ctx('$handle: String!')} {
  product(handle: $handle) {
    id handle title vendor productType descriptionHtml availableForSale
    seo { title description }
    options { name optionValues { name } }
    images(first: 12) { nodes { ${IMAGE} } }
    variants(first: 100) {
      nodes {
        id title availableForSale
        selectedOptions { name value }
        price { ${MONEY} }
        compareAtPrice { ${MONEY} }
        image { ${IMAGE} }
      }
    }
  }
}`;

/** Plusieurs produits par identifiant en une requête (alias p0, p1…). */
export const productsByHandle = (count) => `
query ByHandle${ctx(Array.from({ length: count }, (_, i) => `$h${i}: String!`).join(', '))} {
  ${Array.from({ length: count }, (_, i) => `p${i}: product(handle: $h${i}) { ...Card }`).join('\n  ')}
}
${CARD}`;

const CART_FIELDS = `
fragment CartFields on Cart {
  id checkoutUrl totalQuantity
  cost { subtotalAmount { ${MONEY} } totalAmount { ${MONEY} } }
  lines(first: 50) {
    nodes {
      id quantity
      cost { totalAmount { ${MONEY} } amountPerQuantity { ${MONEY} } }
      merchandise {
        ... on ProductVariant {
          id title availableForSale
          selectedOptions { name value }
          image { ${IMAGE} }
          product { title handle }
        }
      }
    }
  }
}`;

const PAYLOAD = 'cart { ...CartFields } userErrors { field message code }';

export const CART = `query Cart${ctx('$id: ID!')} { cart(id: $id) { ...CartFields } }
${CART_FIELDS}`;

export const CART_CREATE = `mutation CartCreate${ctx('$lines: [CartLineInput!]')} {
  cartCreate(input: { lines: $lines }) { ${PAYLOAD} }
}
${CART_FIELDS}`;

export const CART_ADD = `mutation CartAdd${ctx('$cartId: ID!, $lines: [CartLineInput!]!')} {
  cartLinesAdd(cartId: $cartId, lines: $lines) { ${PAYLOAD} }
}
${CART_FIELDS}`;

export const CART_UPDATE = `mutation CartUpdate${ctx('$cartId: ID!, $lines: [CartLineUpdateInput!]!')} {
  cartLinesUpdate(cartId: $cartId, lines: $lines) { ${PAYLOAD} }
}
${CART_FIELDS}`;

export const CART_REMOVE = `mutation CartRemove${ctx('$cartId: ID!, $lineIds: [ID!]!')} {
  cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { ${PAYLOAD} }
}
${CART_FIELDS}`;
