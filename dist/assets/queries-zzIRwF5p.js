var h={enabled:!0,endpoint:"https://bsr16y-0d.myshopify.com/api/2026-10/graphql.json",token:"",origin:"https://bsr16y-0d.myshopify.com",country:"FR",language:"FR",test:!1};const i=typeof h<"u"&&h||{enabled:!1};class l extends Error{constructor(n,t="api",p=null){super(n),this.kind=t,this.detail=p}}const C=12e3;async function I(e,n={}){if(!i.enabled)throw new l("La boutique n’est pas configurée.","config");const t=new AbortController,p=setTimeout(()=>t.abort(),C),y={"Content-Type":"application/json",Accept:"application/json"};i.token&&(y["X-Shopify-Storefront-Access-Token"]=i.token);const f=JSON.stringify({query:e,variables:{country:i.country,language:i.language,...n}});let r;try{r=await fetch(i.endpoint,{method:"POST",headers:y,body:f,signal:t.signal,credentials:"omit",mode:"cors"})}catch(u){throw new l(u?.name==="AbortError"?"La boutique met trop de temps à répondre. Réessayez dans un instant.":"Impossible de joindre la boutique. Vérifiez votre connexion puis réessayez.","network",u)}finally{clearTimeout(p)}let s=null;try{s=await r.json()}catch{}if(!r.ok){const u=r.status===429||r.status===430?"La boutique est très sollicitée. Réessayez dans un instant.":r.status===401||r.status===403?"La boutique refuse l’accès au catalogue (réglages Shopify à vérifier).":`La boutique a répondu par une erreur (${r.status}). Réessayez dans un instant.`;throw new l(u,"http",s)}if(s?.errors?.length)throw console.error("[NM] Shopify :",s.errors),new l("La boutique a renvoyé une erreur. Réessayez dans un instant.","graphql",s.errors);if(!s?.data)throw new l("Réponse inattendue de la boutique.","graphql");return s.data}function A(e){const n=e?.userErrors||[];if(n.length)throw new l(n.map(t=>t.message).join(" "),"user",n);return e}const m="($country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language)",o=(e="")=>`(${["$country: CountryCode","$language: LanguageCode",e].filter(Boolean).join(", ")}) @inContext(country: $country, language: $language)`,a="amount currencyCode",d="url altText width height",g=`
fragment Card on Product {
  id handle title productType availableForSale
  featuredImage { ${d} }
  priceRange { minVariantPrice { ${a} } maxVariantPrice { ${a} } }
  compareAtPriceRange { minVariantPrice { ${a} } }
}`,b=`
query ShopInfo${m} {
  shop {
    name
    privacyPolicy { title url }
    refundPolicy { title url }
    termsOfService { title url }
    shippingPolicy { title url }
  }
}`,S=`
query Catalog${m} {
  collections(first: 12) { nodes { handle title products(first: 1) { nodes { id } } } }
  products(first: 48, sortKey: BEST_SELLING) { nodes { ...Card } }
}
${g}`,T=`
query Collection${o("$handle: String!")} {
  collection(handle: $handle) { handle title products(first: 48) { nodes { ...Card } } }
}
${g}`,L=`
query Product${o("$handle: String!")} {
  product(handle: $handle) {
    id handle title vendor productType descriptionHtml availableForSale
    seo { title description }
    options { name optionValues { name } }
    images(first: 12) { nodes { ${d} } }
    variants(first: 100) {
      nodes {
        id title availableForSale
        selectedOptions { name value }
        price { ${a} }
        compareAtPrice { ${a} }
        image { ${d} }
      }
    }
  }
}`,R=e=>`
query ByHandle${o(Array.from({length:e},(n,t)=>`$h${t}: String!`).join(", "))} {
  ${Array.from({length:e},(n,t)=>`p${t}: product(handle: $h${t}) { ...Card }`).join(`
  `)}
}
${g}`,c=`
fragment CartFields on Cart {
  id checkoutUrl totalQuantity
  cost { subtotalAmount { ${a} } totalAmount { ${a} } }
  lines(first: 50) {
    nodes {
      id quantity
      cost { totalAmount { ${a} } amountPerQuantity { ${a} } }
      merchandise {
        ... on ProductVariant {
          id title availableForSale
          selectedOptions { name value }
          image { ${d} }
          product { title handle }
        }
      }
    }
  }
}`,$="cart { ...CartFields } userErrors { field message code }",P=`query Cart${o("$id: ID!")} { cart(id: $id) { ...CartFields } }
${c}`,q=`mutation CartCreate${o("$lines: [CartLineInput!]")} {
  cartCreate(input: { lines: $lines }) { ${$} }
}
${c}`,E=`mutation CartAdd${o("$cartId: ID!, $lines: [CartLineInput!]!")} {
  cartLinesAdd(cartId: $cartId, lines: $lines) { ${$} }
}
${c}`,v=`mutation CartUpdate${o("$cartId: ID!, $lines: [CartLineUpdateInput!]!")} {
  cartLinesUpdate(cartId: $cartId, lines: $lines) { ${$} }
}
${c}`,w=`mutation CartRemove${o("$cartId: ID!, $lineIds: [ID!]!")} {
  cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { ${$} }
}
${c}`;export{q as C,L as P,l as S,i as a,A as b,P as c,E as d,v as e,w as f,b as g,S as h,T as i,R as p,I as s};
