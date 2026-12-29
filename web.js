"use strict";
/* Versión instalable: los datos llegan cifrados en datos.json y todo lo que carga la persona queda en este teléfono. */
(()=>{
const LS="mbl.datos",LK="mbl.clave",COL=["vacantes","seguimiento","eventos","tareas","novedades","cvs","config"];
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),a64=u=>btoa(String.fromCharCode(...new Uint8Array(u)));
let S;try{S=JSON.parse(localStorage.getItem(LS))}catch{}S??={};for(const c of COL)S[c]??={};
const subs={},pdf={};
const guardar=()=>{try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){throw{code:"sin_espacio"}}};
const snap=c=>({docs:Object.entries(S[c]).map(([id,d])=>({id,data:()=>structuredClone(d)})),metadata:{fromCache:false}});
const avisar=c=>(subs[c]||[]).forEach(f=>setTimeout(()=>f(snap(c))));
const db={collection:c=>({onSnapshot(f){(subs[c]??=[]).push(f);setTimeout(()=>f(snap(c)));return()=>{subs[c]=subs[c].filter(x=>x!==f)}}}),
 doc:p=>{const i=p.indexOf("/"),c=p.slice(0,i),id=p.slice(i+1);const cambiar=async f=>{const a=S[c][id];f();try{guardar()}catch(e){if(a===undefined)delete S[c][id];else S[c][id]=a;throw e}avisar(c)};
  return{set:d=>cambiar(()=>{S[c][id]=structuredClone(d)}),delete:()=>cambiar(()=>{delete S[c][id]})}}};
async function entregar(filename,data){const f=new File([data],filename,{type:data.type});
  if(navigator.canShare?.({files:[f]})&&matchMedia("(pointer:coarse)").matches){try{await navigator.share({files:[f]})}catch(e){if(e.name==="AbortError")throw{code:"declined"};return bajarA(filename,data)}return}return bajarA(filename,data)}
const bajarA=(filename,data)=>{const a=document.createElement("a");a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
async function derivar(clave,salt){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(clave),"PBKDF2",false,["deriveBits"]);
  return a64(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:b64(salt),iterations:600000},k,256))}
async function abrirPaquete(p,raw){const k=await crypto.subtle.importKey("raw",b64(raw),"AES-GCM",false,["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:b64(p.iv)},k,b64(p.datos))))}
const traer=async()=>{const r=await fetch("datos.json",{cache:"no-cache"});if(!r.ok)throw Error("red");return r.json()};
function mezclar(d){Object.assign(pdf,d.pdf);Object.assign(S.vacantes,d.vacantes);Object.assign(S.cvs,d.cvs);S.config.sync=d.sync;S.config.perfil??=d.perfil;guardar();["vacantes","cvs","config"].forEach(avisar)}
let ultimo="";
async function actualizar(){const raw=localStorage.getItem(LK);if(!raw)return;const p=await traer();if(p.iv===ultimo)return;mezclar(await abrirPaquete(p,raw));ultimo=p.iv}
window.MBL={
 pdf:async id=>{if(!pdf[id])await actualizar();return new Blob([b64(pdf[id])],{type:"application/pdf"})},
 async copia(){await entregar(`mi-busqueda-${new Date().toLocaleDateString("sv")}.json`,new Blob([JSON.stringify({mbl:1,datos:S})],{type:"application/json"}))},
 async restaurar(f){const j=JSON.parse(await f.text());if(j?.mbl!==1||!j.datos)throw Error("formato");const a=S,n={};for(const c of COL){n[c]=j.datos[c]??{};if(typeof n[c]!=="object"||Array.isArray(n[c]))throw Error("formato")}
  S=n;try{guardar()}catch(e){S=a;throw e}COL.forEach(avisar)}};
window.claude={use:async n=>n==="db"?db:n==="downloads"?{save:({filename,data})=>entregar(filename,data)}:null};
const inicio=()=>{const s=document.createElement("script");s.src="app.js";document.body.append(s);navigator.storage?.persist?.().catch(()=>{})};
const caja=document.getElementById("entrada"),instalada=navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
function pedirClave(){caja.innerHTML=`<h1>Mi búsqueda laboral</h1><form><label for="clave">Tu clave<input id="clave" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"></label><button class="btn p">Entrar</button><p id="cl-e" role="alert"></p><p class="soft s">Se pide una sola vez. Lo que cargues queda guardado en este teléfono.</p></form>`;
 caja.querySelector("form").onsubmit=async e=>{e.preventDefault();const b=caja.querySelector("button"),m=caja.querySelector("#cl-e");b.disabled=true;m.textContent="Abriendo tus datos…";
  try{let p;try{p=await traer()}catch{throw Error("Sin conexión. Revisá internet y probá de nuevo.")}
   const raw=await derivar(caja.querySelector("#clave").value.toUpperCase().replace(/[^A-Z0-9]/g,""),p.salt);let d;try{d=await abrirPaquete(p,raw)}catch{throw Error("Esa clave no es correcta. Copiala tal como te llegó.")}
   mezclar(d);localStorage.setItem(LK,raw);ultimo=p.iv;caja.hidden=true;inicio()}
  catch(x){m.textContent=x.message||"No hay espacio en el teléfono para guardar los datos.";b.disabled=false}}}
function pedirInstalar(){caja.innerHTML=`<h1>Instalá la app</h1><ol><li>Tocá <b>Compartir</b>, el cuadrado con la flecha hacia arriba. Si no lo ves, tocá primero los tres puntos.</li><li>Elegí <b>Agregar a pantalla de inicio</b> y después <b>Agregar</b>.</li><li>Abrila desde el ícono nuevo y poné tu clave ahí.</li></ol><button class="btn">Usarla en el navegador</button><p class="soft s">El ícono y el navegador guardan datos por separado: elegí uno solo.</p>`;caja.querySelector("button").onclick=pedirClave}
if(localStorage.getItem(LK)){caja.hidden=true;inicio();actualizar().catch(e=>console.info("sin actualizar",e?.message))}
else if(!instalada&&matchMedia("(pointer:coarse)").matches)pedirInstalar();else pedirClave();
document.addEventListener("visibilitychange",()=>{if(!document.hidden)actualizar().catch(()=>{})});
navigator.serviceWorker?.register("sw.js").catch(()=>{});
})();
