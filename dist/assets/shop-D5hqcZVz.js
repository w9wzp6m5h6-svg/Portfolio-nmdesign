import{m as St,S as Z}from"./main-B45z_5ux.js";import{p as tt,a as r}from"./escape-CDi9HExT.js";import"./preload-helper-PPVm8Dsz.js";import"./lenis-O2mZTKSc.js";var ct={enabled:!0,endpoint:"https://bsr16y-0d.myshopify.com/api/2026-10/graphql.json",token:"",origin:"https://bsr16y-0d.myshopify.com",country:"FR",language:"FR",test:!1};const P=typeof ct<"u"&&ct||{enabled:!1};class C extends Error{constructor(e,a="api",s=null){super(e),this.kind=a,this.detail=s}}const wt=12e3;async function L(t,e={}){if(!P.enabled)throw new C("La boutique n’est pas configurée.","config");const a=new AbortController,s=setTimeout(()=>a.abort(),wt),l={"Content-Type":"application/json",Accept:"application/json"};P.token&&(l["X-Shopify-Storefront-Access-Token"]=P.token);const u=JSON.stringify({query:t,variables:{country:P.country,language:P.language,...e}});let c;try{c=await fetch(P.endpoint,{method:"POST",headers:l,body:u,signal:a.signal,credentials:"omit",mode:"cors"})}catch(m){throw new C(m?.name==="AbortError"?"La boutique met trop de temps à répondre. Réessayez dans un instant.":"Impossible de joindre la boutique. Vérifiez votre connexion puis réessayez.","network",m)}finally{clearTimeout(s)}let n=null;try{n=await c.json()}catch{}if(!c.ok){const m=c.status===429||c.status===430?"La boutique est très sollicitée. Réessayez dans un instant.":c.status===401||c.status===403?"La boutique refuse l’accès au catalogue (réglages Shopify à vérifier).":`La boutique a répondu par une erreur (${c.status}). Réessayez dans un instant.`;throw new C(m,"http",n)}if(n?.errors?.length)throw console.error("[NM] Shopify :",n.errors),new C("La boutique a renvoyé une erreur. Réessayez dans un instant.","graphql",n.errors);if(!n?.data)throw new C("Réponse inattendue de la boutique.","graphql");return n.data}function D(t){const e=t?.userErrors||[];if(e.length)throw new C(e.map(a=>a.message).join(" "),"user",e);return t}const lt=`nm.shop.status:${P.origin||""}`,At={open:300*1e3,empty:900*1e3,locked:900*1e3};async function Et(){try{const e=JSON.parse(sessionStorage.getItem(lt)||"null");if(e&&Date.now()-e.at<(At[e.status]||0))return e.status}catch{}let t;try{t=(await L("query Open { products(first: 1) { nodes { id } } }")).products?.nodes?.length?"open":"empty"}catch(e){t=e instanceof C&&(e.kind==="http"||e.kind==="graphql")?"locked":"error",t==="locked"&&console.info("[NM] boutique Shopify fermée pour le moment (protégée ou indisponible).")}if(t!=="error")try{sessionStorage.setItem(lt,JSON.stringify({status:t,at:Date.now()}))}catch{}return t}const bt="($country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language)",R=(t="")=>`(${["$country: CountryCode","$language: LanguageCode",t].filter(Boolean).join(", ")}) @inContext(country: $country, language: $language)`,I="amount currencyCode",F="url altText width height",et=`
fragment Card on Product {
  id handle title productType availableForSale
  featuredImage { ${F} }
  priceRange { minVariantPrice { ${I} } maxVariantPrice { ${I} } }
  compareAtPriceRange { minVariantPrice { ${I} } }
}`,Lt=`
query ShopInfo${bt} {
  shop {
    name
    privacyPolicy { title url }
    refundPolicy { title url }
    termsOfService { title url }
    shippingPolicy { title url }
  }
}`,qt=`
query Catalog${bt} {
  collections(first: 12) { nodes { handle title products(first: 1) { nodes { id } } } }
  products(first: 48, sortKey: BEST_SELLING) { nodes { ...Card } }
}
${et}`,Ct=`
query Collection${R("$handle: String!")} {
  collection(handle: $handle) { handle title products(first: 48) { nodes { ...Card } } }
}
${et}`,Tt=`
query Product${R("$handle: String!")} {
  product(handle: $handle) {
    id handle title vendor productType descriptionHtml availableForSale
    seo { title description }
    options { name optionValues { name } }
    images(first: 12) { nodes { ${F} } }
    variants(first: 100) {
      nodes {
        id title availableForSale
        selectedOptions { name value }
        price { ${I} }
        compareAtPrice { ${I} }
        image { ${F} }
      }
    }
  }
}`,It=t=>`
query ByHandle${R(Array.from({length:t},(e,a)=>`$h${a}: String!`).join(", "))} {
  ${Array.from({length:t},(e,a)=>`p${a}: product(handle: $h${a}) { ...Card }`).join(`
  `)}
}
${et}`,k=`
fragment CartFields on Cart {
  id checkoutUrl totalQuantity
  cost { subtotalAmount { ${I} } totalAmount { ${I} } }
  lines(first: 50) {
    nodes {
      id quantity
      cost { totalAmount { ${I} } amountPerQuantity { ${I} } }
      merchandise {
        ... on ProductVariant {
          id title availableForSale
          selectedOptions { name value }
          image { ${F} }
          product { title handle }
        }
      }
    }
  }
}`,U="cart { ...CartFields } userErrors { field message code }",Pt=`query Cart${R("$id: ID!")} { cart(id: $id) { ...CartFields } }
${k}`,Rt=`mutation CartCreate${R("$lines: [CartLineInput!]")} {
  cartCreate(input: { lines: $lines }) { ${U} }
}
${k}`,Nt=`mutation CartAdd${R("$cartId: ID!, $lines: [CartLineInput!]!")} {
  cartLinesAdd(cartId: $cartId, lines: $lines) { ${U} }
}
${k}`,xt=`mutation CartUpdate${R("$cartId: ID!, $lines: [CartLineUpdateInput!]!")} {
  cartLinesUpdate(cartId: $cartId, lines: $lines) { ${U} }
}
${k}`,Mt=`mutation CartRemove${R("$cartId: ID!, $lineIds: [ID!]!")} {
  cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { ${U} }
}
${k}`,J=`nm.cart:${P.origin||""}`,X=new Set;let _=null,ut=Promise.resolve();const kt=()=>{try{return localStorage.getItem(J)}catch{return null}},yt=t=>{try{t?localStorage.setItem(J,t):localStorage.removeItem(J)}catch{}};function j(t){_=t||null,yt(_?.id),X.forEach(e=>{try{e(_)}catch(a){console.error("[NM] panier :",a)}})}function Ot(t){return X.add(t),t(_),()=>X.delete(t)}function B(t){const e=ut.then(t,t);return ut=e.catch(()=>{}),e}function Ht(){return B(async()=>{const t=kt();if(!t)return null;const e=await L(Pt,{id:t});return j(e.cart&&e.cart.totalQuantity>0?e.cart:null),e.cart||yt(null),_})}const Dt=t=>t instanceof C&&t.kind==="user"&&(t.detail||[]).some(e=>(e.field||[]).includes("cartId")||/cart.*(not exist|introuvable|n'existe)/i.test(e.message||""));function Ft(t,e=1){return B(async()=>{const a=[{merchandiseId:t,quantity:e}],s=async()=>D((await L(Rt,{lines:a})).cartCreate);let l;if(_?.id)try{l=D((await L(Nt,{cartId:_.id,lines:a})).cartLinesAdd)}catch(u){if(!Dt(u))throw u;l=await s()}else l=await s();return j(l.cart),_})}function Ut(t,e){return e<=0?gt(t):B(async()=>{if(!_?.id)throw new C("Panier introuvable.","user");const a=D((await L(xt,{cartId:_.id,lines:[{id:t,quantity:e}]})).cartLinesUpdate);return j(a.cart),_})}function gt(t){return B(async()=>{if(!_?.id)throw new C("Panier introuvable.","user");const e=D((await L(Mt,{cartId:_.id,lineIds:[t]})).cartLinesRemove);return j(e.cart),_})}function dt(){const t=_?.checkoutUrl;return!t||!/^https:\/\//.test(t)?null:t}const G=new Map;function T(t){if(!t||t.amount==null)return"";const e=t.currencyCode||"EUR";return G.has(e)||G.set(e,new Intl.NumberFormat("fr-FR",{style:"currency",currency:e})),G.get(e).format(Number(t.amount))}function jt(t){const e=t.priceRange?.minVariantPrice,a=t.priceRange?.maxVariantPrice;return e?a&&Number(a.amount)>Number(e.amount)?`<span class="shop-price__from">À partir de</span> ${r(T(e))}`:r(T(e)):""}const at=(t,e)=>{const a=`${tt("boutique/produit")}?p=${encodeURIComponent(t)}`;return e?`${a}&v=${encodeURIComponent(e.split("/").pop())}`:a},K=()=>tt("boutique"),$t=/^https:\/\/cdn\.shopify\.com\//;function pt(t,e){if(!t?.url||!$t.test(t.url))return"";const a=new URL(t.url);return a.searchParams.set("width",String(e)),a.toString()}function M(t,{sizes:e="100vw",alt:a="",cls:s="",eager:l=!1,widths:u=[320,480,720,960,1280,1600,2048]}={}){if(!t?.url||!$t.test(t.url))return"";let c=u.filter(d=>!t.width||d<=t.width);c.length||(c=[t.width||800]);const n=c.map(d=>`${r(pt(t,d))} ${d}w`).join(", "),m=r(pt(t,c[Math.min(2,c.length-1)])),h=t.width&&t.height?` width="${t.width}" height="${t.height}"`:"";return`<img class="${r(s)}" src="${m}" srcset="${n}" sizes="${r(e)}"${h} alt="${r(t.altText||a)}" loading="${l?"eager":"lazy"}" decoding="async"${l?' fetchpriority="high"':""} />`}const Bt=new Set(["P","BR","STRONG","B","EM","I","U","UL","OL","LI","H2","H3","H4","H5","H6","A","BLOCKQUOTE","SPAN","DIV","SMALL","SUB","SUP","HR"]),Vt=new Set(["SCRIPT","STYLE","IFRAME","OBJECT","EMBED","FORM","INPUT","BUTTON","TEXTAREA","SELECT","LINK","META","SVG","MATH","TEMPLATE","VIDEO","AUDIO","IMG","PICTURE","SOURCE","NOSCRIPT"]),mt={H2:"H3",H1:"H3"};function zt(t){const e=new DOMParser().parseFromString(`<div>${t||""}</div>`,"text/html"),a=document.createDocumentFragment(),s=(l,u)=>{l.childNodes.forEach(c=>{if(c.nodeType===Node.TEXT_NODE){u.append(c.textContent);return}if(c.nodeType!==Node.ELEMENT_NODE)return;const n=c.tagName;if(Vt.has(n))return;if(!Bt.has(n)&&!mt[n]){s(c,u);return}const m=document.createElement((mt[n]||n).toLowerCase());if(n==="A"){const h=c.getAttribute("href")||"";/^(https?:|mailto:)/i.test(h)&&(m.setAttribute("href",h),/^https?:/i.test(h)&&(m.setAttribute("target","_blank"),m.setAttribute("rel","noopener noreferrer")))}s(c,m),u.append(m)})};return s(e.body.firstElementChild||e.body,a),a}let W=null;const Qt=()=>W?.open(),Gt=t=>`${t} article${t>1?"s":""}`,Kt=t=>(t.selectedOptions||[]).filter(e=>!(e.name==="Title"&&e.value==="Default Title")).map(e=>`${e.name} : ${e.value}`).join(" · ");function Yt(t){const e=t.merchandise||{},a=e.product?.title||"Article",s=e.product?.handle?at(e.product.handle,e.id):null,l=Kt(e),u=e.image?M(e.image,{sizes:"88px",widths:[120,240],alt:a,cls:"cart-line__img"}):"";return`
    <li class="cart-line" data-line="${r(t.id)}" data-qty="${t.quantity}">
      ${s?`<a class="cart-line__media" href="${r(s)}" tabindex="-1" aria-hidden="true">${u}</a>`:`<span class="cart-line__media">${u}</span>`}
      <div class="cart-line__body">
        <p class="cart-line__title">${s?`<a href="${r(s)}">${r(a)}</a>`:r(a)}</p>
        ${l?`<p class="cart-line__variant">${r(l)}</p>`:""}
        <p class="cart-line__unit">${r(T(t.cost?.amountPerQuantity))} l’unité</p>
        <div class="cart-line__actions">
          <div class="qty" role="group" aria-label="Quantité de ${r(a)}">
            <button class="qty__btn" type="button" data-line-action="dec" aria-label="Diminuer la quantité">−</button>
            <span class="qty__value">${t.quantity}</span>
            <button class="qty__btn" type="button" data-line-action="inc" aria-label="Augmenter la quantité">+</button>
          </div>
          <button class="cart-line__remove" type="button" data-line-action="remove">Retirer<span class="visually-hidden"> ${r(a)}</span></button>
        </div>
      </div>
      <p class="cart-line__total">${r(T(t.cost?.totalAmount))}</p>
    </li>`}function Jt(){const t=document.getElementById("cart");if(!t)return;W=St(t);const e=i=>t.querySelector(i),a=e("[data-cart-lines]"),s=e("[data-cart-empty]"),l=e("[data-cart-foot]"),u=e("[data-cart-status]"),c=e("[data-cart-subtotal]"),n=e("[data-cart-total-row]"),m=e("[data-cart-total]"),h=e("[data-cart-checkout]"),d=document.querySelectorAll("[data-cart-count]"),f=document.querySelectorAll("[data-cart-open]"),b=(i,v=!1)=>{u.textContent=i||"",u.classList.toggle("is-error",!!i&&v)},p=i=>{t.querySelector(".sheet__panel").setAttribute("aria-busy",String(i)),a.querySelectorAll("button").forEach(v=>{v.disabled=i})},y=i=>{const v=i?.totalQuantity||0;d.forEach(E=>{E.textContent=String(v),E.classList.toggle("is-empty",v===0)}),f.forEach(E=>E.setAttribute("aria-label",`Panier, ${Gt(v)}`));const A=i?.lines?.nodes||[];if(a.innerHTML=A.map(Yt).join(""),s.hidden=A.length>0,l.hidden=A.length===0,!A.length)return;const w=i.cost?.subtotalAmount,$=i.cost?.totalAmount;c.textContent=T(w);const N=$&&w&&Number($.amount)!==Number(w.amount);n.hidden=!N,N&&(m.textContent=T($));const q=dt();h.hidden=!q,q&&(h.href=q)};f.forEach(i=>i.addEventListener("click",()=>W.open())),Ot(y),Ht().catch(i=>b(i.message,!0)),a.addEventListener("click",async i=>{const v=i.target.closest("[data-line-action]");if(!v)return;const A=v.closest("[data-line]"),w=Number(A.dataset.qty),$=v.dataset.lineAction;p(!0),b("Mise à jour du panier…");try{$==="remove"?await gt(A.dataset.line):await Ut(A.dataset.line,$==="inc"?w+1:w-1),b($==="remove"||$==="dec"&&w<=1?"Article retiré du panier.":"Quantité mise à jour.")}catch(N){b(N.message,!0)}finally{p(!1)}}),h.addEventListener("click",i=>{if(!dt()){i.preventDefault(),b("Le paiement n’est pas disponible pour le moment. Réessayez dans un instant.",!0);return}h.classList.add("is-busy"),h.setAttribute("aria-busy","true")}),window.addEventListener("pageshow",()=>{h.classList.remove("is-busy"),h.removeAttribute("aria-busy")}),_t(document)}let Y=null;function _t(t=document){Y||(Y=L(Lt).then(({shop:e})=>["termsOfService","refundPolicy","shippingPolicy","privacyPolicy"].map(a=>e?.[a]).filter(a=>a?.url&&/^https:\/\//.test(a.url))).catch(()=>[])),Y.then(e=>t.querySelectorAll("[data-shop-policies]").forEach(a=>{a.innerHTML=e.map(s=>`<a href="${r(s.url)}" target="_blank" rel="noopener">${r(s.title)}</a>`).join(""),a.hidden=e.length===0}))}const Xt='<svg class="mark" viewBox="-6 -6 132 112" fill="none" aria-hidden="true"><polyline class="mark__line" points="0,100 0,0 60,100 60,0 90,60 120,0 120,100" /></svg>';function Wt(t,{eager:e=!1}={}){const a=t.compareAtPriceRange?.minVariantPrice,s=a&&Number(a.amount)>Number(t.priceRange?.minVariantPrice?.amount||0),l=t.featuredImage?M(t.featuredImage,{sizes:"(max-width: 620px) 50vw, (max-width: 1100px) 33vw, 25vw",alt:t.title,cls:"shop-card__img",eager:e}):`<span class="shop-card__placeholder">${Xt}</span>`;return`
    <li class="shop-card${t.availableForSale?"":" is-soldout"}">
      <a class="shop-card__link" href="${r(at(t.handle))}">
        <span class="shop-card__media">${l}${t.availableForSale?"":'<span class="shop-card__flag label">Épuisé</span>'}</span>
        <span class="shop-card__meta">
          ${t.productType?`<span class="shop-card__type label">${r(t.productType)}</span>`:""}
          <span class="shop-card__title">${r(t.title)}</span>
          <span class="shop-card__price">${jt(t)}${s?` <s class="shop-price__was">${r(T(a))}</s>`:""}</span>
        </span>
      </a>
    </li>`}function vt(){const t=document.querySelector("[data-shop-catalog]"),e=document.querySelector("[data-shop-closed]");t&&(t.hidden=!0),e&&(e.hidden=!1),requestAnimationFrame(()=>Z.refresh())}function ht(){const t=document.querySelector("[data-shop-catalog]");if(!t)return;const e=t.querySelector("[data-shop-grid]"),a=t.querySelector("[data-shop-filters]"),s=t.querySelector("[data-shop-status]"),l=new Map,u=d=>{if(e.setAttribute("aria-busy","false"),!d.length){e.innerHTML="",s.innerHTML='Aucun produit en ligne pour le moment. Pour un projet sur mesure, <button class="link" type="button" data-open-brief>décrivez-le ici</button>.';return}s.textContent="",e.innerHTML=d.map((f,b)=>Wt(f,{eager:b<4})).join(""),requestAnimationFrame(()=>Z.refresh())},c=(d,f)=>{e.setAttribute("aria-busy","false"),e.innerHTML="",s.innerHTML=`${r(d.message)} <button class="link" type="button" data-shop-retry>Réessayer</button>`,s.querySelector("[data-shop-retry]").addEventListener("click",f,{once:!0})},n=()=>{e.setAttribute("aria-busy","true"),e.classList.add("is-loading")},m=async d=>{a.querySelectorAll("[data-collection]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.collection===d)));const f=new URL(location.href);if(d?f.searchParams.set("c",d):f.searchParams.delete("c"),history.replaceState(history.state,"",f),l.has(d)){u(l.get(d));return}n();try{const p=(await L(Ct,{handle:d})).collection?.products?.nodes||[];l.set(d,p),u(p)}catch(b){c(b,()=>m(d))}finally{e.classList.remove("is-loading")}},h=async()=>{n(),s.textContent="";try{const d=await L(qt),f=d.products?.nodes||[];if(!f.length){vt();return}l.set("",f);const b=(d.collections?.nodes||[]).filter(y=>y.products?.nodes?.length&&y.handle!=="frontpage");b.length>1&&(a.innerHTML=['<button class="chip" type="button" data-collection="" aria-pressed="true">Tout</button>',...b.map(y=>`<button class="chip" type="button" data-collection="${r(y.handle)}" aria-pressed="false">${r(y.title)}</button>`)].join(""),a.hidden=!1,a.addEventListener("click",y=>{const i=y.target.closest("[data-collection]");i&&m(i.dataset.collection)}));const p=new URLSearchParams(location.search).get("c");p&&b.some(y=>y.handle===p)?await m(p):u(f)}catch(d){c(d,h)}finally{e.classList.remove("is-loading")}};h()}const Zt=t=>t.length===1&&t[0].optionValues.length===1&&t[0].optionValues[0].name==="Default Title",ft=t=>String(t||"").split("/").pop();function te(t){const e=document.querySelector("[data-product]");e&&(e.setAttribute("aria-busy","false"),e.innerHTML=`
    <div class="product-missing">
      <p class="label">Boutique</p>
      <h1 class="product-missing__title">${t==="error"?"La boutique ne répond pas pour le moment.":"La boutique en ligne ouvre bientôt."}</h1>
      <div class="product-missing__actions">
        <a class="btn" href="${r(tt("offres"))}">Voir les offres<span class="btn__arrow" aria-hidden="true">→</span></a>
        <button class="btn btn--ghost" type="button" data-open-brief>Démarrer un projet<span class="btn__arrow" aria-hidden="true">→</span></button>
      </div>
    </div>`,document.title="Boutique — NM Design")}function ee(){const t=document.querySelector("[data-product]");if(!t)return;const e=new URLSearchParams(location.search),a=(e.get("p")||"").trim(),s=(n="Ce produit n’est pas (ou plus) disponible en ligne.")=>{t.setAttribute("aria-busy","false"),t.innerHTML=`
      <div class="product-missing">
        <p class="label">Boutique</p>
        <h1 class="product-missing__title">${r(n)}</h1>
        <a class="btn" href="${r(K())}">Voir la boutique<span class="btn__arrow" aria-hidden="true">→</span></a>
      </div>`,document.title="Produit introuvable — Boutique NM Design"},l=n=>{t.setAttribute("aria-busy","false"),t.innerHTML=`
      <div class="product-missing">
        <p class="label">Boutique</p>
        <h1 class="product-missing__title">${r(n.message)}</h1>
        <div class="product-missing__actions">
          <button class="btn" type="button" data-retry>Réessayer<span class="btn__arrow" aria-hidden="true">→</span></button>
          <a class="btn btn--ghost" href="${r(K())}">Retour à la boutique<span class="btn__arrow" aria-hidden="true">→</span></a>
        </div>
      </div>`,t.querySelector("[data-retry]").addEventListener("click",u,{once:!0})};if(!/^[a-z0-9][a-z0-9-]{0,254}$/i.test(a)){s();return}async function u(){t.setAttribute("aria-busy","true");let n;try{n=(await L(Tt,{handle:a})).product}catch(m){l(m);return}if(!n){s();return}c(n,e.get("v"))}function c(n,m){const h=n.variants?.nodes||[];if(!h.length){s();return}const d=n.options||[],f=n.images?.nodes?.length?n.images.nodes:h.map(o=>o.image).filter(Boolean).slice(0,1),b=Zt(d);let p=h.find(o=>ft(o.id)===m)||h.find(o=>o.availableForSale)||h[0];const y=Object.fromEntries(p.selectedOptions.map(o=>[o.name,o.value]));t.setAttribute("aria-busy","false"),t.innerHTML=`
      <nav class="product__crumbs label" aria-label="Fil d’Ariane">
        <a href="${r(K())}">Boutique</a><span aria-hidden="true">/</span><span aria-current="page">${r(n.title)}</span>
      </nav>
      <div class="product__layout">
        <div class="product__gallery">
          <div class="product__stage" data-stage>${f[0]?M(f[0],{eager:!0,sizes:"(max-width: 900px) 100vw, 56vw",alt:n.title,cls:"product__img"}):""}</div>
          ${f.length>1?`<div class="product__thumbs" role="group" aria-label="Images du produit">${f.map((o,S)=>`
            <button class="product__thumb" type="button" data-thumb="${S}" aria-pressed="${S===0}" aria-label="Afficher l’image ${S+1} sur ${f.length}">
              ${M(o,{sizes:"72px",widths:[160,240],alt:""})}
            </button>`).join("")}</div>`:""}
        </div>
        <div class="product__info">
          <div class="product__panel">
            <p class="product__type label">${r(n.productType||n.vendor||"Boutique")}</p>
            <h1 class="product__title">${r(n.title)}</h1>
            <p class="product__price" data-price></p>
            <p class="product__stock" data-stock></p>
            <form class="product__form" novalidate>
              ${b?"":d.map((o,S)=>`
                <fieldset class="option" data-option="${r(o.name)}">
                  <legend class="option__legend"><span class="label">${r(o.name)}</span> <span class="option__current" data-current></span></legend>
                  <div class="option__values">
                    ${o.optionValues.map(g=>`
                      <label class="option__pill">
                        <input type="radio" name="opt-${S}" value="${r(g.name)}"${y[o.name]===g.name?" checked":""} />
                        <span>${r(g.name)}<span class="option__note" data-note></span></span>
                      </label>`).join("")}
                  </div>
                </fieldset>`).join("")}
              <div class="product__buy">
                <div class="qty qty--lg" role="group" aria-label="Quantité">
                  <button class="qty__btn" type="button" data-step="-1" aria-label="Diminuer la quantité">−</button>
                  <input class="qty__input" type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="Quantité" data-qty />
                  <button class="qty__btn" type="button" data-step="1" aria-label="Augmenter la quantité">+</button>
                </div>
                <button class="btn product__add" type="submit" data-add><span data-add-label>Ajouter au panier</span><span class="btn__arrow" aria-hidden="true">→</span></button>
              </div>
              <p class="product__status" role="status" aria-live="polite" data-status></p>
            </form>
            <div class="product__desc" data-desc></div>
            <p class="product__secure">Paiement sécurisé sur la page de commande Shopify. Les taxes et frais éventuels sont indiqués avant validation.</p>
            <p class="product__policies" data-shop-policies hidden></p>
          </div>
        </div>
      </div>`;const i=o=>t.querySelector(o),v=i("[data-stage]"),A=i("[data-price]"),w=i("[data-stock]"),$=i("[data-add]"),N=i("[data-add-label]"),q=i("[data-status]"),E=i("[data-qty]");i("[data-desc]").append(zt(n.descriptionHtml));const nt=(o,S)=>{o&&(v.innerHTML=M(o,{eager:!0,sizes:"(max-width: 900px) 100vw, 56vw",alt:n.title,cls:"product__img"}),t.querySelectorAll("[data-thumb]").forEach(g=>g.setAttribute("aria-pressed",String(Number(g.dataset.thumb)===S))))};t.querySelectorAll("[data-thumb]").forEach(o=>o.addEventListener("click",()=>nt(f[Number(o.dataset.thumb)],Number(o.dataset.thumb))));const st=o=>h.find(S=>S.selectedOptions.every(g=>o[g.name]===g.value)),rt=()=>{if(p=st(y),t.querySelectorAll("[data-option]").forEach(g=>{const O=g.dataset.option;g.querySelector("[data-current]").textContent=y[O]||"",g.querySelectorAll("input").forEach(H=>{const Q=st({...y,[O]:H.value});H.disabled=!Q;const it=Q&&!Q.availableForSale;H.closest(".option__pill").classList.toggle("is-soldout",!!it),H.closest(".option__pill").querySelector("[data-note]").textContent=it?" — épuisé":""})}),!p){A.innerHTML="",w.textContent="Cette combinaison n’est pas proposée.",w.className="product__stock is-out",$.disabled=!0,N.textContent="Indisponible";return}const o=p.compareAtPrice&&Number(p.compareAtPrice.amount)>Number(p.price.amount)?p.compareAtPrice:null;if(A.innerHTML=`${r(T(p.price))}${o?` <s class="shop-price__was">${r(T(o))}</s>`:""}`,w.textContent=p.availableForSale?"Disponible":"Épuisé",w.className=`product__stock ${p.availableForSale?"is-in":"is-out"}`,$.disabled=!p.availableForSale,N.textContent=p.availableForSale?"Ajouter au panier":"Épuisé",p.image){const g=f.findIndex(O=>O.url===p.image.url);g>=0&&nt(f[g],g)}const S=new URL(location.href);S.searchParams.set("v",ft(p.id)),history.replaceState(history.state,"",S)};t.querySelectorAll("[data-option] input").forEach(o=>o.addEventListener("change",()=>{y[o.closest("[data-option]").dataset.option]=o.value,q.textContent="",rt()}));const V=()=>{const o=Math.round(Number(E.value));E.value=String(Number.isFinite(o)?Math.min(99,Math.max(1,o)):1)};E.addEventListener("change",V),t.querySelectorAll("[data-step]").forEach(o=>o.addEventListener("click",()=>{E.value=String(Number(E.value||1)+Number(o.dataset.step)),V()})),i(".product__form").addEventListener("submit",async o=>{if(o.preventDefault(),!!p?.availableForSale){V(),$.disabled=!0,$.classList.add("is-busy"),q.className="product__status",q.textContent="Ajout au panier…";try{await Ft(p.id,Number(E.value)),q.textContent="Ajouté au panier.",Qt()}catch(S){q.textContent=S.message,q.classList.add("is-error")}finally{$.disabled=!p?.availableForSale,$.classList.remove("is-busy")}}}),rt(),_t(t),document.title=`${n.seo?.title||n.title} — Boutique NM Design`;const ot=n.seo?.description||n.descriptionHtml?.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,160);ot&&document.querySelector('meta[name="description"]')?.setAttribute("content",ot);const z=new URL(location.href);z.search=`?p=${encodeURIComponent(n.handle)}`,z.hash="";let x=document.querySelector('link[rel="canonical"]');x||(x=document.createElement("link"),x.rel="canonical",document.head.append(x)),x.href=z.toString(),requestAnimationFrame(()=>Z.refresh())}u()}async function ae(){const t=[...document.querySelectorAll("[data-shop-product]")],e=[...new Set(t.map(s=>s.dataset.shopProduct).filter(s=>/^[a-z0-9][a-z0-9-]*$/.test(s)))].slice(0,10);if(!e.length)return;let a;try{a=await L(It(e.length),Object.fromEntries(e.map((s,l)=>[`h${l}`,s])))}catch(s){console.warn("[NM] offres en ligne indisponibles :",s.message);return}e.forEach((s,l)=>{const u=a[`p${l}`];if(!u)return;const c=u.priceRange?.minVariantPrice,n=Number(u.priceRange?.maxVariantPrice?.amount)>Number(c?.amount);t.filter(m=>m.dataset.shopProduct===s).forEach(m=>{const h=m.querySelector("[data-shop-slot]")||m;u.availableForSale?h.insertAdjacentHTML("beforeend",`<a class="btn btn--ghost shop-buy" href="${r(at(s))}">
          <span>Commander en ligne<span class="shop-buy__price">${n?"dès ":""}${r(T(c))}</span></span><span class="btn__arrow" aria-hidden="true">→</span></a>`):h.insertAdjacentHTML("beforeend",'<p class="shop-buy shop-buy--out label">Complet en ligne pour le moment</p>')})})}async function ie(){const t=await Et(),e=document.body.dataset.page;if(document.documentElement.dataset.shop=t,t!=="open"){e==="shop"&&(t==="error"?ht:vt)(),e==="product"&&te(t);return}document.querySelectorAll("[data-shop-link]").forEach(a=>{a.hidden=!1}),Jt(),e==="shop"&&ht(),e==="product"&&ee(),e==="offers"&&ae()}export{ie as initShop};
